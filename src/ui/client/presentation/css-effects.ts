/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function observeCssEffects(root: HTMLElement, accepts: (target: Element, animation: CSSAnimation | CSSTransition) => boolean, relevant: (event: AnimationEvent | TransitionEvent, target: Element) => boolean, changed: () => void) {
  const animations = new Map<CSSAnimation | CSSTransition, Element>();
  const watched = new WeakMap<Animation, Promise<Animation>>();
  const pending = new Set<Element>();
  let disposed = false;

  function prune() {
    for (const [animation, target] of animations) if (!root.contains(target) || !accepts(target, animation)) animations.delete(animation);
    for (const target of pending) if (!root.contains(target)) pending.delete(target);
  }

  function refresh(element: Element, subtree = false) {
    if (disposed) return;

    for (const target of pending) if (target === element || (subtree && element.contains(target))) pending.delete(target);
    for (const [animation, target] of animations) {
      if (target === element || (subtree && element.contains(target)) || !root.contains(target)) animations.delete(animation);
    }
    if (!root.contains(element)) return;

    for (const animation of element.getAnimations({ subtree })) {
      if (!(animation instanceof CSSAnimation || animation instanceof CSSTransition)) continue;
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      if (!target || !accepts(target, animation)) continue;

      animations.set(animation, target);
      if (animation.playState === "finished" || animation.playState === "idle") continue;
      const completion = animation.finished;
      if (watched.get(animation) === completion) continue;

      watched.set(animation, completion);
      const observed = animation;

      function settled() {
        if (disposed || !animations.has(observed) || watched.get(observed) !== completion || !target) return;

        pending.add(target);
        changed();
      }

      void completion.then(settled, settled);
    }
  }

  function event(event: Event) {
    if (!(event instanceof AnimationEvent || event instanceof TransitionEvent) || !(event.target instanceof Element) || !relevant(event, event.target)) return;

    pending.add(event.target);
    changed();
  }

  const events = ["transitionrun", "transitionend", "transitioncancel", "animationstart", "animationend", "animationcancel"];
  for (const name of events) root.addEventListener(name, event, true);

  return {
    refresh,
    prune,
    some(predicate: (animation: CSSAnimation | CSSTransition) => boolean) {
      prune();
      for (const target of Array.from(pending)) refresh(target);
      for (const animation of animations.keys()) {
        if (animation.playState === "idle") animations.delete(animation);
        else if (predicate(animation)) return true;
      }
      return false;
    },
    disconnect() {
      disposed = true;
      animations.clear();
      pending.clear();
      for (const name of events) root.removeEventListener(name, event, true);
    }
  };
}
