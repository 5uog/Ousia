/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isThemeBackground, isBackgroundMode } from "./theme-background";
import type { ThemeBackground, BackgroundMode } from "./theme-background";
import { isThemeVisuals } from "./theme-visuals";
import type { ThemeVisuals } from "./theme-visuals";
import { EMPTY_THEME_COLORS, isThemeColors } from "./theme-colors";
import type { ThemeColors } from "./theme-colors";
import { scheduledTheme } from "./theme-schedule";
import { THEMES, LANGUAGES } from "./appearance";
import type { Appearance, Language, Theme } from "./appearance";
import { exactRecord, isNonnegativeInteger } from "../shared/validation";

export type AppearanceProjection = Readonly<{
  revision: number;
  language: Language;
  theme: Theme;
  colors: ThemeColors;
  visuals: ThemeVisuals;
  backgroundImage: ThemeBackground;
  backgroundMode: BackgroundMode
}>;

export function resolveTheme(appearance: Appearance, systemDark: boolean, now = new Date()): Theme {
  if (appearance.theme === "custom") return appearance.customTheme.base;
  if (appearance.theme === "scheduled") return scheduledTheme(appearance.themeSchedule, now);

  return appearance.theme === "system" ? (systemDark ? "dark" : "light") : appearance.theme;
}

export function isAppearanceProjection(value: unknown): value is AppearanceProjection {
  return exactRecord(value, ["revision", "language", "theme", "colors", "visuals", "backgroundImage", "backgroundMode"]) && isBackgroundMode(value.backgroundMode) && isThemeBackground(value.backgroundImage) && isThemeVisuals(value.visuals) && isThemeColors(value.colors) && isNonnegativeInteger(value.revision) && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
}

export function activeThemeColors(appearance: Appearance): ThemeColors {
  return appearance.theme === "custom" ? appearance.customTheme.colors : EMPTY_THEME_COLORS;
}
