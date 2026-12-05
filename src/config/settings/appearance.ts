/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isThemeBackground, isBackgroundMode } from "./theme-background";
import type { ThemeBackground, BackgroundMode } from "./theme-background";
import { isThemeVisuals, sameThemeVisuals } from "./theme-visuals";
import type { ThemeVisuals } from "./theme-visuals";
import { isCustomTheme, sameCustomTheme } from "./custom-theme";
import type { CustomTheme } from "./custom-theme";
import { isThemeSchedule, sameThemeSchedule } from "./theme-schedule";
import type { ThemeSchedule } from "./theme-schedule";
import { exactRecord } from "../shared/validation";
import { THEMES } from "./theme-base";

export { THEMES } from "./theme-base";
export type { Theme } from "./theme-base";

export const SPLASH_DURATION = Object.freeze({ minimum: 5, maximum: 20, initial: 5, step: 1, millisecondsPerSecond: 1000 });

export const LANGUAGES = ["en", "ja"] as const;
export const THEME_MODES = [...THEMES, "system", "scheduled", "custom"] as const;

export type Language = (typeof LANGUAGES)[number];
export type ThemeMode = (typeof THEME_MODES)[number];

export interface SplashPreferences {
  showSplash: boolean;
  splashMinimumSeconds: number;
  playSplashGif: boolean;
}

export function isSplashMinimumSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SPLASH_DURATION.minimum && value <= SPLASH_DURATION.maximum;
}

export interface Appearance extends SplashPreferences {
  language: Language;
  theme: ThemeMode;
  themeSchedule: ThemeSchedule;
  customTheme: CustomTheme;
  visuals: ThemeVisuals;
  backgroundImage: ThemeBackground;
  backgroundMode: BackgroundMode;
  showTaskbar: boolean;
}

export const APPEARANCE_FIELDS = ["language", "theme", "themeSchedule", "customTheme", "visuals", "backgroundImage", "backgroundMode", "showTaskbar", "showSplash", "splashMinimumSeconds", "playSplashGif"] as const satisfies readonly (keyof Appearance)[];

export function sameAppearance(left: Appearance, right: Appearance): boolean {
  return APPEARANCE_FIELDS.every((field) => {
    if (field === "themeSchedule") return sameThemeSchedule(left.themeSchedule, right.themeSchedule);
    if (field === "customTheme") return sameCustomTheme(left.customTheme, right.customTheme);
    if (field === "visuals") return sameThemeVisuals(left.visuals, right.visuals);
    return left[field] === right[field];
  });
}

export function normalizeSplashMinimumSeconds(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(SPLASH_DURATION.maximum, Math.max(SPLASH_DURATION.minimum, Math.round(value))) : fallback;
}

export function isAppearance(value: unknown): value is Appearance {
  return exactRecord(value, APPEARANCE_FIELDS) && typeof value.showTaskbar === "boolean" && typeof value.showSplash === "boolean" && typeof value.playSplashGif === "boolean" && isSplashMinimumSeconds(value.splashMinimumSeconds) && LANGUAGES.some((language) => language === value.language) && isThemeSchedule(value.themeSchedule) && isCustomTheme(value.customTheme) && isThemeVisuals(value.visuals) && isThemeBackground(value.backgroundImage) && isBackgroundMode(value.backgroundMode) && THEME_MODES.some((theme) => theme === value.theme);
}
