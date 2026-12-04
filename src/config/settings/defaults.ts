/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { APPEARANCE_FIELDS, isAppearance, SPLASH_DURATION } from "./appearance";
import type { Appearance, SplashPreferences } from "./appearance";
import { exactRecord } from "../shared/validation";

export const DEFAULT_SPLASH_PREFERENCES: Readonly<SplashPreferences> = Object.freeze({ showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: false });
export const DEFAULT_APPEARANCE: Appearance = { language: "en", theme: "dark", showTaskbar: false, ...DEFAULT_SPLASH_PREFERENCES };

export function restoreAppearance(value: unknown): Appearance | null {
  if (isAppearance(value)) return value;
  if (!exactRecord(value, APPEARANCE_FIELDS.filter((field) => field !== "playSplashGif"))) return null;

  const restored = { ...value, playSplashGif: DEFAULT_SPLASH_PREFERENCES.playSplashGif };
  return isAppearance(restored) ? restored : null;
}
