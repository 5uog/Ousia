/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isRecord } from "../../shared/validation";

export const HIGH_CONTRAST_PROJECTION = Object.freeze({ property: "--theme-high-contrast", enabled: 1 });

export const THEME_PERCENT = Object.freeze({ minimum: 0, standard: 100, maximum: 200, step: 1 });
export const THEME_VISUALS = {
  glassTransparency: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.standard, initial: THEME_PERCENT.standard, property: "--glass-transparency" },
  glassBlur: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.maximum, initial: THEME_PERCENT.standard, property: "--glass-blur-strength" },
  shadowStrength: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.maximum, initial: THEME_PERCENT.standard, property: "--shadow-strength" },
  cornerScale: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.maximum, initial: THEME_PERCENT.standard, property: "--corner-scale" },
  backgroundBrightness: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.maximum, initial: THEME_PERCENT.standard, property: "--background-brightness" },
  backgroundBlur: { minimum: THEME_PERCENT.minimum, maximum: THEME_PERCENT.maximum, initial: THEME_PERCENT.minimum, property: "--background-blur" }
} as const;

export const CORNER_PRESETS = Object.freeze({ sharp: THEME_PERCENT.minimum, standard: THEME_PERCENT.standard, rounded: 150 });

export type ThemeVisualKey = keyof typeof THEME_VISUALS;
export type ThemeVisuals = Readonly<Record<ThemeVisualKey, number>>;
export const BACKGROUND_VISUAL_KEYS = ["backgroundBrightness", "backgroundBlur"] as const satisfies readonly ThemeVisualKey[];
export const THEME_VISUAL_KEYS = Object.keys(THEME_VISUALS) as ThemeVisualKey[];
export const THEME_EFFECT_KEYS = THEME_VISUAL_KEYS.filter((key) => !BACKGROUND_VISUAL_KEYS.some((backgroundKey) => backgroundKey === key));
export const DEFAULT_THEME_VISUALS = Object.freeze(Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, THEME_VISUALS[key].initial])) as ThemeVisuals);

export function isThemeVisualValue(key: ThemeVisualKey, value: unknown): value is number {
  const { minimum, maximum } = THEME_VISUALS[key];
  return typeof value === "number" && Number.isInteger(value) && value >= minimum && value <= maximum;
}

export function isThemeVisuals(value: unknown): value is ThemeVisuals {
  return exactRecord(value, THEME_VISUAL_KEYS) && THEME_VISUAL_KEYS.every((key) => isThemeVisualValue(key, value[key]));
}

export function restoreThemeVisuals(value: unknown): ThemeVisuals | null {
  if (!isRecord(value)) return null;
  const restored = { ...DEFAULT_THEME_VISUALS, ...value };
  return isThemeVisuals(restored) ? restored : null;
}

export function sameThemeVisuals(left: ThemeVisuals, right: ThemeVisuals): boolean {
  return THEME_VISUAL_KEYS.every((key) => left[key] === right[key]);
}
