/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { projectStyleProperty, projectAttribute } from "./style-projection";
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

export function observePresentation(root: HTMLElement, values: PresentationValues, active: boolean, reducedMotion: boolean): PresentationObservation {
  const shell = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.shell);
  const contextHelp = shell?.dataset.contextHelp;
  const tooltips = shell?.dataset.tooltips;
  const delay = Number(shell?.dataset.tooltipDelay);
  const scrollbars = root.dataset.scrollbars;
  const regions = [...root.querySelectorAll<HTMLElement>(PRESENTATION_PROJECTION.scrollRegions)];
  const scrollbarsApplied = isScrollbarMode(scrollbars) && regions.length > 0 && regions.every((region) => getComputedStyle(region).overflowY === (scrollbars === "always" ? "scroll" : "auto"));
  const style = getComputedStyle(root);
  const motion = Number(style.getPropertyValue(PRESENTATION_PROJECTION.motionScale));
  const uiAnimations = root.dataset.uiAnimations;
  const speed = Number(root.dataset.animationSpeed);
  const suppressed = motionSuppressed(values, active, reducedMotion);
  const motionEnabled = values.uiAnimations && !suppressed;
  const effectsSettled = motionEnabled || (style.transitionProperty === "none" && !root.getAnimations({ subtree: true }).some((animation) => animation instanceof CSSAnimation || animation instanceof CSSTransition));
  const ambientSettled = !suppressed || !root.querySelector(PRESENTATION_PROJECTION.animatedLogo);
  const matchesMotion = effectsSettled && ambientSettled && isAnimationSpeed(speed) && uiAnimations === String(values.uiAnimations) && root.dataset.motionEnabled === String(motionEnabled) && motion === motionScale(values, suppressed);
  const transition = root.dataset.pageTransition;
  const panel = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.pagePanel);
  const animationName = panel ? getComputedStyle(panel).animationName : null;
  const expectedAnimation = isPageTransition(transition) && motionEnabled ? PRESENTATION_PROJECTION.pageAnimations[transition] : PRESENTATION_PROJECTION.pageAnimations.none;

  return { syncReducedMotion: matchesMotion && root.dataset.syncReducedMotion === String(values.syncReducedMotion) ? values.syncReducedMotion : null, pauseInactive: matchesMotion && root.dataset.pauseInactive === String(values.pauseInactive) ? values.pauseInactive : null, pageTransition: isPageTransition(transition) && animationName === expectedAnimation ? transition : null, animationSpeed: matchesMotion && isAnimationSpeed(speed) ? speed : null, uiAnimations: matchesMotion ? uiAnimations === "true" : null, statusBar: Boolean(root.querySelector(PRESENTATION_PROJECTION.statusBar)), tooltips: tooltips === undefined ? null : tooltips === "true", tooltipDelay: isTooltipDelay(delay) ? delay : null, contextHelp: contextHelp === undefined ? null : contextHelp === "true", scrollbars: scrollbarsApplied && isScrollbarMode(scrollbars) ? scrollbars : null };
}
