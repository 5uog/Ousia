/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isThemeBackground, isBackgroundMode } from "./theme-background";
import type { ThemeBackground, BackgroundMode } from "./theme-background";
import { isThemeVisuals, sameThemeVisuals, THEME_PERCENT } from "./theme-visuals";
import type { ThemeVisuals } from "./theme-visuals";
import { EMPTY_THEME_COLORS, isThemeColors, sameThemeColors } from "./theme-colors";
import type { ThemeColors } from "./theme-colors";
import { scheduledTheme } from "./theme-schedule";
import { THEMES, LANGUAGES } from "../appearance/appearance";
import type { Appearance, Language, Theme } from "../appearance/appearance";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";

export type AppearanceProjection = Readonly<{
  revision: number;
  language: Language;
  theme: Theme;
  colors: ThemeColors;
  visuals: ThemeVisuals;
  backgroundImage: ThemeBackground;
  backgroundMode: BackgroundMode | null;
  highContrast: boolean
}>;

export function resolveTheme(appearance: Appearance, systemDark: boolean, now = new Date()): Theme {
  if (appearance.theme === "custom") return appearance.customTheme.base;
  if (appearance.theme === "scheduled") return scheduledTheme(appearance.themeSchedule, now);

  return appearance.theme === "system" ? (systemDark ? "dark" : "light") : appearance.theme;
}

export function isAppearanceProjection(value: unknown): value is AppearanceProjection {
  if (!exactRecord(value, ["revision", "language", "theme", "colors", "visuals", "backgroundImage", "backgroundMode", "highContrast"])) return false;

  const identity = isNonnegativeInteger(value.revision) && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
  const presentation = typeof value.highContrast === "boolean" && isThemeVisuals(value.visuals) && isThemeColors(value.colors);
  return identity && presentation && (value.backgroundMode === null || isBackgroundMode(value.backgroundMode)) && isThemeBackground(value.backgroundImage);
}

export function sameAppearanceProjection(left: AppearanceProjection, right: AppearanceProjection): boolean {
  if (left.revision !== right.revision || left.language !== right.language || left.theme !== right.theme) return false;

  const sameBackground = left.backgroundImage === right.backgroundImage && left.backgroundMode === right.backgroundMode;
  return sameBackground && left.highContrast === right.highContrast && sameThemeColors(left.colors, right.colors) && sameThemeVisuals(left.visuals, right.visuals);
}

export const HIGH_CONTRAST_COLORS = Object.freeze({ dark: Object.freeze({ accent: "#ffff00", background: "#000000", panel: "#000000", sidebar: "#000000", "text-primary": "#ffffff", "text-secondary": "#ffffff", border: "#ffffff", "gain-positive": "#80ff80", "gain-negative": "#ff9ca8", "gain-neutral": "#ffffff", "badge-background": "#a00000", "badge-foreground": "#ffffff" }), light: Object.freeze({ accent: "#003399", background: "#ffffff", panel: "#ffffff", sidebar: "#ffffff", "text-primary": "#000000", "text-secondary": "#000000", border: "#000000", "gain-positive": "#005a20", "gain-negative": "#a00000", "gain-neutral": "#000000", "badge-background": "#a00000", "badge-foreground": "#ffffff" }) }) satisfies Readonly<Record<Theme, ThemeColors>>;

export function effectiveThemeVisuals(appearance: Appearance): ThemeVisuals {
  if (!appearance.highContrast) return appearance.visuals;

  const { minimum } = THEME_PERCENT;
  return { ...appearance.visuals, glassTransparency: minimum, glassBlur: minimum, shadowStrength: minimum };
}

export function effectiveThemeBackground(appearance: Appearance): ThemeBackground {
  return appearance.highContrast ? null : appearance.backgroundImage;
}

export function activeThemeColors(appearance: Appearance, resolvedTheme: Theme): ThemeColors {
  if (appearance.highContrast) return HIGH_CONTRAST_COLORS[resolvedTheme];

  return appearance.theme === "custom" ? appearance.customTheme.colors : EMPTY_THEME_COLORS;
}
