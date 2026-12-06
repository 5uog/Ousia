/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../shared/validation";
import type { ParameterlessMessageId } from "../shared/messages/types";
import type { SettingLocation } from "./definition";

export interface PresentationValues {
  uiAnimations: boolean;
  scrollbars: ScrollbarMode;
  contextHelp: boolean;
  tooltipDelay: number;
  tooltips: boolean;
  statusBar: boolean;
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

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

const VALIDATORS = { uiAnimations: isBoolean, scrollbars: isScrollbarMode, contextHelp: isBoolean, tooltipDelay: isTooltipDelay, tooltips: isBoolean, statusBar: isBoolean } satisfies { [K in keyof PresentationValues]: (value: unknown) => value is PresentationValues[K] };
export const PRESENTATION_FIELDS = Object.keys(VALIDATORS) as (keyof PresentationValues)[];
export type PresentationField = keyof PresentationValues;
export const DEFAULT_PRESENTATION: Readonly<PresentationValues> = Object.freeze({ uiAnimations: true, scrollbars: "always", contextHelp: true, tooltipDelay: TOOLTIP_DELAY.initial, tooltips: true, statusBar: false });
export const PRESENTATION_LOCATIONS = {
  uiAnimations: { category: "interface", section: "animation" },
  scrollbars: { category: "interface", section: "auxiliary" },
  contextHelp: { category: "interface", section: "auxiliary" },
  tooltipDelay: { category: "interface", section: "auxiliary" },
  tooltips: { category: "interface", section: "auxiliary" },
  statusBar: { category: "interface", section: "auxiliary" }
} as const satisfies Record<PresentationField, SettingLocation>;
export const PRESENTATION_LABELS = { uiAnimations: "ui.interface.uiAnimations", scrollbars: "ui.interface.scrollbars", contextHelp: "ui.interface.contextHelp", tooltipDelay: "ui.interface.tooltipDelay", tooltips: "ui.interface.tooltips", statusBar: "ui.interface.statusBar" } as const satisfies Record<PresentationField, ParameterlessMessageId>;

export function presentationTarget(key: PresentationField) {
  return `presentation-${key}`;
}

export function isPresentationValues(value: unknown): value is PresentationValues {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => VALIDATORS[key](value[key]));
}

export function samePresentation(left: PresentationValues, right: PresentationValues): boolean {
  return PRESENTATION_FIELDS.every((key) => left[key] === right[key]);
}

export type PresentationObservation = { [K in PresentationField]: PresentationValues[K] | null };

export function isPresentationObservation(value: unknown): value is PresentationObservation {
  return exactRecord(value, PRESENTATION_FIELDS) && PRESENTATION_FIELDS.every((key) => value[key] === null || VALIDATORS[key](value[key]));
}

export function motionScale(values: PresentationValues): number {
  return values.uiAnimations ? 1 : 0;
}
