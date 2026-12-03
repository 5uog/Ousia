/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SPLASH_DURATION = Object.freeze({ minimum: 5, maximum: 20, initial: 5, step: 1, millisecondsPerSecond: 1000 });

export const LANGUAGES = ["en", "ja"] as const;
export const THEMES = ["dark", "light"] as const;

export type Language = (typeof LANGUAGES)[number];
export type Theme = (typeof THEMES)[number];

export interface SplashPreferences {
  showSplash: boolean;
  splashMinimumSeconds: number;
}

export function isSplashMinimumSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SPLASH_DURATION.minimum && value <= SPLASH_DURATION.maximum;
}

export interface Appearance extends SplashPreferences {
  language: Language;
  theme: Theme;
  showTaskbar: boolean;
}
