/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { APPEARANCE_FIELDS, isAppearance, SPLASH_DURATION } from "./appearance";
import type { Appearance, SplashPreferences } from "./appearance";
import { DEFAULT_THEME_SCHEDULE } from "./theme-schedule";
import { exactRecord, isRecord } from "../shared/validation";

export const DEFAULT_SPLASH_PREFERENCES: Readonly<SplashPreferences> = Object.freeze({ showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: false });
export const DEFAULT_APPEARANCE: Appearance = { language: "en", theme: "dark", themeSchedule: DEFAULT_THEME_SCHEDULE, showTaskbar: false, ...DEFAULT_SPLASH_PREFERENCES };

export function restoreAppearance(value: unknown): Appearance | null {
  if (isAppearance(value)) return value;
  if (!isRecord(value)) return null;
  const missing = APPEARANCE_FIELDS.filter((field) => !Object.hasOwn(value, field));
  if (missing.some((field) => field !== "playSplashGif" && field !== "themeSchedule") || !exactRecord(value, APPEARANCE_FIELDS.filter((field) => !missing.includes(field)))) return null;

  const restored = { playSplashGif: DEFAULT_SPLASH_PREFERENCES.playSplashGif, themeSchedule: DEFAULT_THEME_SCHEDULE, ...value };
  return isAppearance(restored) ? restored : null;
}
