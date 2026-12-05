/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord } from "../shared/validation";

export const SPLASH_DURATION = Object.freeze({ minimum: 5, maximum: 20, initial: 5, step: 1, millisecondsPerSecond: 1000 });

export const LANGUAGES = ["en", "ja"] as const;
export const THEMES = ["dark", "light"] as const;
export const THEME_MODES = [...THEMES, "system"] as const;

export type Language = (typeof LANGUAGES)[number];
export type Theme = (typeof THEMES)[number];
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
  showTaskbar: boolean;
}

export const APPEARANCE_FIELDS = ["language", "theme", "showTaskbar", "showSplash", "splashMinimumSeconds", "playSplashGif"] as const satisfies readonly (keyof Appearance)[];

export function sameAppearance(left: Appearance, right: Appearance): boolean {
  return APPEARANCE_FIELDS.every((field) => left[field] === right[field]);
}

export function normalizeSplashMinimumSeconds(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(SPLASH_DURATION.maximum, Math.max(SPLASH_DURATION.minimum, Math.round(value))) : fallback;
}

export function isAppearance(value: unknown): value is Appearance {
  return exactRecord(value, APPEARANCE_FIELDS) && typeof value.showTaskbar === "boolean" && typeof value.showSplash === "boolean" && typeof value.playSplashGif === "boolean" && isSplashMinimumSeconds(value.splashMinimumSeconds) && LANGUAGES.some((language) => language === value.language) && THEME_MODES.some((theme) => theme === value.theme);
}
