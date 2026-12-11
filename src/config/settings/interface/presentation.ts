/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger, isRecord } from "../../shared/validation";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import type { SettingLocation } from "../definition";

export interface PresentationValues {
  pauseInactive: boolean;
  syncReducedMotion: boolean;
  pageTransition: PageTransition;
  animationSpeed: AnimationSpeed;
  uiAnimations: boolean;
  scrollbars: ScrollbarMode;
  contextHelp: boolean;
  tooltipDelay: number;
  tooltips: boolean;
}

export const TOOLTIP_DELAY = Object.freeze({ initial: 0, minimum: 0, step: 1, maximum: 2 ** 31 - 1 });

export function isTooltipDelay(value: unknown): value is number {
  return isNonnegativeInteger(value) && value <= TOOLTIP_DELAY.maximum;
}

export const SCROLLBAR_MODES = ["auto", "always"] as const;
export type ScrollbarMode = (typeof SCROLLBAR_MODES)[number];

export function isScrollbarMode(value: unknown): value is ScrollbarMode {
  return SCROLLBAR_MODES.some((mode) => mode === value);
}

export const ANIMATION_SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2] as const;
export type AnimationSpeed = (typeof ANIMATION_SPEEDS)[number];
export const DEFAULT_ANIMATION_SPEED: AnimationSpeed = 1;

export function isAnimationSpeed(value: unknown): value is AnimationSpeed {
  return ANIMATION_SPEEDS.some((speed) => speed === value);
}

export const PAGE_TRANSITIONS = ["none", "fade", "slide"] as const;
export type PageTransition = (typeof PAGE_TRANSITIONS)[number];

export function isPageTransition(value: unknown): value is PageTransition {
  return PAGE_TRANSITIONS.some((transition) => transition === value);
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

const VALIDATORS = { pauseInactive: isBoolean, syncReducedMotion: isBoolean, pageTransition: isPageTransition, animationSpeed: isAnimationSpeed, uiAnimations: isBoolean, scrollbars: isScrollbarMode, contextHelp: isBoolean, tooltipDelay: isTooltipDelay, tooltips: isBoolean } satisfies { [K in keyof PresentationValues]: (value: unknown) => value is PresentationValues[K] };
export const PRESENTATION_FIELDS = Object.keys(VALIDATORS) as (keyof PresentationValues)[];
export type PresentationField = keyof PresentationValues;
export const DEFAULT_PRESENTATION: Readonly<PresentationValues> = Object.freeze({ pauseInactive: false, syncReducedMotion: true, pageTransition: "none", animationSpeed: DEFAULT_ANIMATION_SPEED, uiAnimations: true, scrollbars: "always", contextHelp: true, tooltipDelay: TOOLTIP_DELAY.initial, tooltips: true });
export const PRESENTATION_LOCATIONS = {
  pauseInactive: { category: "interface", section: "animation" },
  syncReducedMotion: { category: "interface", section: "animation" },
  pageTransition: { category: "interface", section: "animation" },
  animationSpeed: { category: "interface", section: "animation" },
  uiAnimations: { category: "interface", section: "animation" },
  scrollbars: { category: "interface", section: "auxiliary" },
  contextHelp: { category: "interface", section: "auxiliary" },
  tooltipDelay: { category: "interface", section: "auxiliary" },
  tooltips: { category: "interface", section: "auxiliary" }
} as const satisfies Record<PresentationField, SettingLocation>;
export const PRESENTATION_LABELS = { pauseInactive: "ui.interface.pauseInactive", syncReducedMotion: "ui.interface.syncReducedMotion", pageTransition: "ui.interface.pageTransition", animationSpeed: "ui.interface.animationSpeed", uiAnimations: "ui.interface.uiAnimations", scrollbars: "ui.interface.scrollbars", contextHelp: "ui.interface.contextHelp", tooltipDelay: "ui.interface.tooltipDelay", tooltips: "ui.interface.tooltips" } as const satisfies Record<PresentationField, ParameterlessMessageId>;

export function presentationTarget(key: PresentationField) {
  return `presentation-${key}`;
}

export function isPresentationValues(value: unknown): value is PresentationValues {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => VALIDATORS[key](value[key]));
}

export function restorePresentation(value: unknown): PresentationValues | null {
  if (isPresentationValues(value)) return value;
  if (!isRecord(value)) return null;

  const { statusBar: legacyVisibility, ...preferences } = value;
  if (legacyVisibility !== undefined && typeof legacyVisibility !== "boolean") return null;

  const restored = { pauseInactive: DEFAULT_PRESENTATION.pauseInactive, syncReducedMotion: DEFAULT_PRESENTATION.syncReducedMotion, ...preferences };
  return isPresentationValues(restored) ? restored : null;
}

export function samePresentation(left: PresentationValues, right: PresentationValues): boolean {
  return PRESENTATION_FIELDS.every((key) => left[key] === right[key]);
}

export type PresentationObservation = { [K in PresentationField]: PresentationValues[K] | null };

export function isPresentationObservation(value: unknown): value is PresentationObservation {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => value[key] === null || VALIDATORS[key](value[key]));
}

export function motionSuppressed(values: Pick<PresentationValues, "pauseInactive" | "syncReducedMotion">, active: boolean, reducedMotion: boolean): boolean {
  return (values.pauseInactive && !active) || (values.syncReducedMotion && reducedMotion);
}

export function motionScale(values: Pick<PresentationValues, "uiAnimations" | "animationSpeed">, suppressed = false): number {
  return values.uiAnimations && !suppressed ? DEFAULT_ANIMATION_SPEED / values.animationSpeed : 0;
}
