/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "./style-projection";
import { observeCssEffects } from "./css-effects";
import type { GeometryMeasurements } from "./geometry";
import { PRESENTATION_PROJECTION } from "../../../config/ui/presentation/presentation";
import { isPageTransition, isAnimationSpeed, motionScale, motionSuppressed, isScrollbarMode, isTooltipDelay } from "../../../config/settings/interface/presentation";
import type { PresentationValues, PresentationObservation } from "../../../config/settings/interface/presentation";

export function projectPresentation(root: HTMLElement, values: PresentationValues, active: boolean, reducedMotion: boolean) {
  const suppressed = motionSuppressed(values, active, reducedMotion);
  projectAttribute(root, "data-page-transition", values.pageTransition);
  projectAttribute(root, "data-animation-speed", String(values.animationSpeed));
  projectAttribute(root, "data-ui-animations", String(values.uiAnimations));
  projectAttribute(root, "data-pause-inactive", String(values.pauseInactive));
  projectAttribute(root, "data-sync-reduced-motion", String(values.syncReducedMotion));
  projectAttribute(root, "data-motion-enabled", String(values.uiAnimations && !suppressed));
  projectStyleProperty(root.style, PRESENTATION_PROJECTION.motionScale, String(motionScale(values, suppressed)));
  projectAttribute(root, "data-scrollbars", values.scrollbars);
}

const STRUCTURE_DEPENDENCIES = { shell: PRESENTATION_PROJECTION.shell, regions: PRESENTATION_PROJECTION.scrollRegionDependencies, panel: PRESENTATION_PROJECTION.pagePanelDependencies, status: PRESENTATION_PROJECTION.statusBar, logo: PRESENTATION_PROJECTION.animatedLogo } as const;
type StructureField = keyof typeof STRUCTURE_DEPENDENCIES;
const structureFields = Object.keys(STRUCTURE_DEPENDENCIES) as StructureField[];
const structureSelector = Object.values(STRUCTURE_DEPENDENCIES).join(", ");

export function observePresentation(root: HTMLElement, values: PresentationValues, active: boolean, reducedMotion: boolean, changed: () => void) {
  const suppressed = motionSuppressed(values, active, reducedMotion);
  const motionEnabled = values.uiAnimations && !suppressed;
  const dirty = new Set<StructureField>(structureFields);
  let shell: HTMLElement | null = null;
  let regions: HTMLElement[] = [];
  let panel: HTMLElement | null = null;
  let status = false;
  let logo = false;
  let scrollbarsApplied: boolean | undefined;
  let animationName: string | null | undefined;
  let effectsInvalidated = true;
  const changedEffects = new Set<Element>();
  const effects = !motionEnabled ? observeCssEffects(root, () => true, () => true, changed) : null;

  function mark(field: StructureField) {
    dirty.add(field);
    if (field === "regions") scrollbarsApplied = undefined;
    if (field === "panel") animationName = undefined;
  }

  function markElement(element: Element, oldClasses?: readonly string[]) {
    let relevant = false;
    for (const field of structureFields) {
      if (!element.matches(STRUCTURE_DEPENDENCIES[field]) && !oldClasses?.some((name) => STRUCTURE_DEPENDENCIES[field].split(", ").includes(`.${name}`))) continue;

      mark(field);
      relevant = true;
    }
    return relevant;
  }

  function markSubtree(node: Node) {
    if (!(node instanceof Element)) return false;

    let relevant = markElement(node);
    for (const element of node.querySelectorAll(structureSelector)) if (markElement(element)) relevant = true;
    return relevant;
  }

  function update(records: readonly MutationRecord[]) {
    let relevant = false;
    for (const record of records) {
      if (record.type === "childList") {
        for (const node of [...record.addedNodes, ...record.removedNodes]) if (markSubtree(node)) relevant = true;
        continue;
      }
      if (!(record.target instanceof Element)) continue;

      const target = record.target;
      const attribute = record.attributeName;
      if (target === root) {
        if (attribute === "data-scrollbars") scrollbarsApplied = undefined;
        else if (attribute === "data-page-transition" || attribute === "data-motion-enabled") {
          animationName = undefined;
          effectsInvalidated = true;
        } else if (attribute !== "data-ui-animations" && attribute !== "data-animation-speed" && attribute !== "data-pause-inactive" && attribute !== "data-sync-reduced-motion") continue;
        relevant = true;
        continue;
      }
      if (target === document.body && attribute === "data-active-tab") {
        scrollbarsApplied = undefined;
        relevant = true;
        continue;
      }
      if (target === shell && (attribute === "data-context-help" || attribute === "data-tooltips" || attribute === "data-tooltip-delay")) {
        relevant = true;
        continue;
      }
      if (attribute === "class") {
        if (markElement(target, (record.oldValue ?? "").split(/\s+/u))) relevant = true;
      } else if (attribute === "data-panel") {
        mark("regions");
        mark("panel");
        relevant = true;
      } else if (attribute === "style" || attribute === "hidden") {
        if (regions.includes(target as HTMLElement)) {
          scrollbarsApplied = undefined;
          relevant = true;
        }
        if (target === panel) {
          animationName = undefined;
          relevant = true;
        }
        if (effects && attribute === "style" && /(?:animation|transition)(?:-[\w-]+)?\s*:/u.test(`${record.oldValue ?? ""};${target.getAttribute("style") ?? ""}`)) {
          changedEffects.add(target);
          relevant = true;
        }
      }
    }
    return relevant;
  }

  const mutations = new MutationObserver((records) => {
    effects?.prune();
    if (update(records)) changed();
  });
  mutations.observe(root, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeOldValue: true,
    attributeFilter: ["class", "style", "hidden", "data-panel", "data-active-tab", "data-context-help", "data-tooltips", "data-tooltip-delay", "data-scrollbars", "data-page-transition", "data-motion-enabled", "data-ui-animations", "data-animation-speed", "data-pause-inactive", "data-sync-reduced-motion"]
  });

  function refreshStructure() {
    if (dirty.has("shell")) shell = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.shell);
    if (dirty.has("regions")) regions = Array.from(root.querySelectorAll<HTMLElement>(PRESENTATION_PROJECTION.scrollRegions));
    if (dirty.has("panel")) {
      const next = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.pagePanel);
      if (next && next !== panel) changedEffects.add(next);
      panel = next;
    }
    if (dirty.has("status")) status = Boolean(root.querySelector(PRESENTATION_PROJECTION.statusBar));
    if (dirty.has("logo")) logo = Boolean(root.querySelector(PRESENTATION_PROJECTION.animatedLogo));
    dirty.clear();
  }

  return {
    refresh() {
      scrollbarsApplied = undefined;
      animationName = undefined;
      effectsInvalidated = true;
    },
    read(measurements: GeometryMeasurements): PresentationObservation {
      update(mutations.takeRecords());
      refreshStructure();
      const style = measurements.style(root);
      if (effects) {
        if (effectsInvalidated) effects.refresh(root, true);
        else for (const target of changedEffects) effects.refresh(target);
      }
      effectsInvalidated = false;
      changedEffects.clear();

      const contextHelp = shell?.dataset.contextHelp;
      const tooltips = shell?.dataset.tooltips;
      const delay = Number(shell?.dataset.tooltipDelay);
      const scrollbars = root.dataset.scrollbars;
      scrollbarsApplied ??= isScrollbarMode(scrollbars) && regions.length > 0 && regions.every((region) => measurements.style(region).overflowY === (scrollbars === "always" ? "scroll" : "auto"));
      const motion = Number(style.getPropertyValue(PRESENTATION_PROJECTION.motionScale));
      const uiAnimations = root.dataset.uiAnimations;
      const speed = Number(root.dataset.animationSpeed);
      const effectsSettled = motionEnabled || (style.transitionProperty === "none" && !effects?.some(() => true));
      const ambientSettled = !suppressed || !logo;
      const matchesMotion = effectsSettled && ambientSettled && isAnimationSpeed(speed) && uiAnimations === String(values.uiAnimations) && root.dataset.motionEnabled === String(motionEnabled) && motion === motionScale(values, suppressed);
      const transition = root.dataset.pageTransition;
      if (animationName === undefined) animationName = panel ? measurements.style(panel).animationName : null;
      const expectedAnimation = isPageTransition(transition) && motionEnabled ? PRESENTATION_PROJECTION.pageAnimations[transition] : PRESENTATION_PROJECTION.pageAnimations.none;

      return { syncReducedMotion: matchesMotion && root.dataset.syncReducedMotion === String(values.syncReducedMotion) ? values.syncReducedMotion : null, pauseInactive: matchesMotion && root.dataset.pauseInactive === String(values.pauseInactive) ? values.pauseInactive : null, pageTransition: isPageTransition(transition) && animationName === expectedAnimation ? transition : null, animationSpeed: matchesMotion && isAnimationSpeed(speed) ? speed : null, uiAnimations: matchesMotion ? uiAnimations === "true" : null, statusBar: status, tooltips: tooltips === undefined ? null : tooltips === "true", tooltipDelay: isTooltipDelay(delay) ? delay : null, contextHelp: contextHelp === undefined ? null : contextHelp === "true", scrollbars: scrollbarsApplied && isScrollbarMode(scrollbars) ? scrollbars : null };
    },
    disconnect() {
      mutations.disconnect();
      effects?.disconnect();
      changedEffects.clear();
      regions = [];
      shell = null;
      panel = null;
    }
  };
}
