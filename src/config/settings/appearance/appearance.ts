/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isThemePresetLibrary, sameThemePresetLibrary } from "../theme/theme-presets";
import type { ThemeDefinition, ThemePresetLibrary } from "../theme/theme-presets";
import { isThemeBackground, isBackgroundMode } from "../theme/theme-background";
import { isThemeVisuals, sameThemeVisuals } from "../theme/theme-visuals";
import { isCustomTheme, sameCustomTheme } from "../theme/custom-theme";
import { isThemeSchedule, sameThemeSchedule } from "../theme/theme-schedule";
import { isSplashBackgroundMode, isSplashGifSpeed, isSplashGifRepetition } from "../splash/splash";
import type { SplashBackgroundMode, SplashGifRepetition } from "../splash/splash";
import { isThemeColor } from "../theme/theme-colors";
import { isWindowSize } from "../desktop/window-geometry";
import type { WindowSize } from "../desktop/window-geometry";
import { exactRecord } from "../../shared/validation";
import { THEME_MODES } from "../theme/theme-base";
import { isPresentationValues, samePresentation } from "../interface/presentation";
import type { PresentationValues } from "../interface/presentation";
import { isSidebarValues, sameSidebar } from "../interface/sidebar";
import type { SidebarValues } from "../interface/sidebar";
import { isInterfaceValues, sameInterface } from "../interface/interface";
import type { InterfaceValues } from "../interface/interface";

export { THEMES, THEME_MODES } from "../theme/theme-base";
export type { Theme, ThemeMode } from "../theme/theme-base";

export const SPLASH_DURATION = Object.freeze({ minimum: 5, maximum: 20, initial: 5, step: 1, millisecondsPerSecond: 1000 });

export const LANGUAGES = ["en", "ja"] as const;

export type Language = (typeof LANGUAGES)[number];

export interface SplashPreferences {
  splashSize: WindowSize;
  splashImage: string | null;
  splashBackgroundMode: SplashBackgroundMode;
  splashBackgroundColor: string;
  splashBackgroundImage: string | null;
  splashGifSpeed: number;
  splashGifRepetition: SplashGifRepetition;
  showSplash: boolean;
  splashMinimumSeconds: number;
  playSplashGif: boolean;
}

export function isSplashMinimumSeconds(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= SPLASH_DURATION.minimum && value <= SPLASH_DURATION.maximum;
}

export interface Appearance extends SplashPreferences, ThemeDefinition {
  typography: InterfaceValues;
  presentation: PresentationValues;
  sidebar: SidebarValues;
  language: Language;
  themePresets: ThemePresetLibrary;
  highContrast: boolean;
  showTaskbar: boolean;
}

export const APPEARANCE_FIELDS = ["presentation", "typography", "sidebar", "language", "theme", "themeSchedule", "customTheme", "visuals", "backgroundImage", "backgroundMode", "themePresets", "highContrast", "showTaskbar", "splashSize", "splashImage", "splashBackgroundMode", "splashBackgroundColor", "splashBackgroundImage", "splashGifSpeed", "splashGifRepetition", "showSplash", "splashMinimumSeconds", "playSplashGif"] as const satisfies readonly (keyof Appearance)[];

function sameAppearanceField(left: Appearance, right: Appearance, field: (typeof APPEARANCE_FIELDS)[number]): boolean {
  if (field === "splashSize") return left.splashSize.width === right.splashSize.width && left.splashSize.height === right.splashSize.height;
  if (field === "presentation") return samePresentation(left.presentation, right.presentation);
  if (field === "sidebar") return sameSidebar(left.sidebar, right.sidebar);
  if (field === "typography") return sameInterface(left.typography, right.typography);
  if (field === "themeSchedule") return sameThemeSchedule(left.themeSchedule, right.themeSchedule);
  if (field === "customTheme") return sameCustomTheme(left.customTheme, right.customTheme);
  if (field === "visuals") return sameThemeVisuals(left.visuals, right.visuals);
  if (field === "themePresets") return sameThemePresetLibrary(left.themePresets, right.themePresets);
  return left[field] === right[field];
}

export function sameAppearance(left: Appearance, right: Appearance): boolean {
  return APPEARANCE_FIELDS.every((field) => sameAppearanceField(left, right, field));
}

export function shareAppearance(current: Appearance, next: Appearance): Appearance {
  const shared = { ...next };
  let changed = false;

  function share<K extends keyof Appearance>(field: K) {
    if (sameAppearanceField(current, next, field)) shared[field] = current[field];
    else changed = true;
  }

  for (const field of APPEARANCE_FIELDS) share(field);
  return changed ? shared : current;
}

export function normalizeSplashMinimumSeconds(value: number, fallback: number): number {
  return Number.isFinite(value) ? Math.min(SPLASH_DURATION.maximum, Math.max(SPLASH_DURATION.minimum, Math.round(value))) : fallback;
}

export function isAppearance(value: unknown): value is Appearance {
  return exactRecord(value, APPEARANCE_FIELDS) && isPresentationValues(value.presentation) && isSidebarValues(value.sidebar) && isInterfaceValues(value.typography) && isWindowSize(value.splashSize) && isThemeBackground(value.splashImage) && isSplashBackgroundMode(value.splashBackgroundMode) && isThemeColor(value.splashBackgroundColor) && isThemeBackground(value.splashBackgroundImage) && (value.splashBackgroundMode !== "image" || value.splashBackgroundImage !== null) && isSplashGifSpeed(value.splashGifSpeed) && isSplashGifRepetition(value.splashGifRepetition) && typeof value.showTaskbar === "boolean" && typeof value.showSplash === "boolean" && typeof value.playSplashGif === "boolean" && isSplashMinimumSeconds(value.splashMinimumSeconds) && LANGUAGES.some((language) => language === value.language) && isThemeSchedule(value.themeSchedule) && isCustomTheme(value.customTheme) && isThemeVisuals(value.visuals) && isThemeBackground(value.backgroundImage) && isBackgroundMode(value.backgroundMode) && isThemePresetLibrary(value.themePresets) && typeof value.highContrast === "boolean" && THEME_MODES.some((theme) => theme === value.theme);
}
