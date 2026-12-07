/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isPresentationObservation, PRESENTATION_FIELDS } from "./presentation";
import type { PresentationObservation } from "./presentation";
import { isSidebarObservation, SIDEBAR_FIELDS } from "./sidebar";
import type { SidebarObservation } from "./sidebar";
import { exactRecord, isNonnegativeInteger, isRecord } from "../../shared/validation";
import type { ParameterlessMessageId } from "../../shared/messages/types";

export const UI_SCALE = Object.freeze({ initial: 100, choices: [50, 67, 75, 80, 90, 100, 110, 125, 133, 140, 150, 175] as const });
const LEGACY_UI_SCALE = Object.freeze({ minimum: 75, maximum: 200, retired: [25, 33] as const });

export const DEFAULT_FONT = "";
export const FONT_DISCOVERY_ERRORS = ["Error", "NotAllowedError", "NotSupportedError", "SecurityError", "UnknownError", "InvalidStateError", "AbortError"] as const;
export type FontDiscoveryError = (typeof FONT_DISCOVERY_ERRORS)[number];

export function fontDiscoveryError(value: unknown): FontDiscoveryError {
  return FONT_DISCOVERY_ERRORS.find((error) => error === value) ?? "Error";
}

export function isFontFamily(value: unknown): value is string {
  return typeof value === "string" && value.trim() === value && !/[\p{Cc}\p{Cf}]/u.test(value);
}

export const BASE_FONT_SIZE = Object.freeze({ minimum: 12, maximum: 22, initial: 16, step: 1 });

export function isBaseFontSize(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= BASE_FONT_SIZE.minimum && value <= BASE_FONT_SIZE.maximum;
}

export const NUMERIC_FONT_MODES = ["default", "monospace", "proportional"] as const;
export const NUMERIC_FONT_PREFIX = "family:";
export const DEFAULT_NUMERIC_FONT = NUMERIC_FONT_MODES[0];

export function numericFontFamily(value: string): string | null {
  return value.startsWith(NUMERIC_FONT_PREFIX) ? value.slice(NUMERIC_FONT_PREFIX.length) : null;
}

export function isNumericFont(value: unknown): value is string {
  if (typeof value !== "string") return false;
  if (NUMERIC_FONT_MODES.some((mode) => mode === value)) return true;

  const family = numericFontFamily(value);
  return family !== null && family !== DEFAULT_FONT && isFontFamily(family);
}

export const UI_DENSITIES = ["compact", "standard", "comfortable"] as const;
export type UiDensity = (typeof UI_DENSITIES)[number];
export const DEFAULT_DENSITY: UiDensity = "standard";

export function isUiDensity(value: unknown): value is UiDensity {
  return UI_DENSITIES.some((density) => density === value);
}

export interface InterfaceValues {
  uiScale: number;
  fontFamily: string;
  fontSize: number;
  numericFont: string;
  density: UiDensity;
}

export const INTERFACE_FIELDS = ["uiScale", "fontFamily", "fontSize", "numericFont", "density"] as const satisfies readonly (keyof InterfaceValues)[];
export type InterfaceField = (typeof INTERFACE_FIELDS)[number];
export const DEFAULT_INTERFACE: Readonly<InterfaceValues> = Object.freeze({ uiScale: UI_SCALE.initial, fontFamily: DEFAULT_FONT, fontSize: BASE_FONT_SIZE.initial, numericFont: DEFAULT_NUMERIC_FONT, density: DEFAULT_DENSITY });
export const INTERFACE_LOCATION = { category: "interface", section: "typography" } as const;
export const INTERFACE_LABELS = { uiScale: "ui.interface.uiScale", fontFamily: "ui.interface.fontFamily", fontSize: "ui.interface.fontSize", numericFont: "ui.interface.numericFont", density: "ui.interface.density" } as const satisfies Record<InterfaceField, ParameterlessMessageId>;

export function isUiScale(value: unknown): value is number {
  return UI_SCALE.choices.some((choice) => choice === value);
}

export function isInterfaceValues(value: unknown): value is InterfaceValues {
  return exactRecord(value, INTERFACE_FIELDS) && isUiScale(value.uiScale) && isFontFamily(value.fontFamily) && isBaseFontSize(value.fontSize) && isNumericFont(value.numericFont) && isUiDensity(value.density);
}

export function restoreInterface(value: unknown): InterfaceValues | null {
  if (!isRecord(value)) return null;

  const restored = { ...DEFAULT_INTERFACE, ...value };
  const scale = restored.uiScale;
  if (!isUiScale(scale) && typeof scale === "number" && Number.isInteger(scale) && ((scale >= LEGACY_UI_SCALE.minimum && scale <= LEGACY_UI_SCALE.maximum) || LEGACY_UI_SCALE.retired.some((choice) => choice === scale))) {
    restored.uiScale = UI_SCALE.choices.reduce((nearest, choice) => Math.abs(choice - scale) < Math.abs(nearest - scale) ? choice : nearest);
  }

  return isInterfaceValues(restored) ? restored : null;
}

export function sameInterface(left: InterfaceValues, right: InterfaceValues): boolean {
  return INTERFACE_FIELDS.every((key) => left[key] === right[key]);
}

export type InterfaceObservation = Readonly<{
  revision: number;
  sidebar: SidebarObservation;
  presentation: PresentationObservation;
  values: { [K in InterfaceField]: InterfaceValues[K] | null }
}>;

export function sameInterfaceObservation(left: InterfaceObservation, right: InterfaceObservation): boolean {
  return left.revision === right.revision && INTERFACE_FIELDS.every((key) => left.values[key] === right.values[key]) && PRESENTATION_FIELDS.every((key) => left.presentation[key] === right.presentation[key]) && SIDEBAR_FIELDS.every((field) => left.sidebar[field] === right.sidebar[field]);
}

export function isInterfaceObservation(value: unknown): value is InterfaceObservation {
  if (!exactRecord(value, ["revision", "values", "sidebar", "presentation"]) || !isPresentationObservation(value.presentation) || !isSidebarObservation(value.sidebar) || !isNonnegativeInteger(value.revision) || !exactRecord(value.values, INTERFACE_FIELDS)) return false;

  return (value.values.uiScale === null || isUiScale(value.values.uiScale)) && (value.values.fontFamily === null || isFontFamily(value.values.fontFamily)) && (value.values.fontSize === null || isBaseFontSize(value.values.fontSize)) && (value.values.numericFont === null || isNumericFont(value.values.numericFont)) && (value.values.density === null || isUiDensity(value.values.density));
}
