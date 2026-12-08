/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_SPLASH_SIZE, DEFAULT_SPLASH_BACKGROUND_MODE, DEFAULT_SPLASH_BACKGROUND_COLOR, DEFAULT_SPLASH_GIF_SPEED, DEFAULT_SPLASH_GIF_REPETITION } from "../splash/splash";
import { APPEARANCE_FIELDS, isAppearance, SPLASH_DURATION } from "./appearance";
import type { Appearance, SplashPreferences } from "./appearance";
import { EMPTY_THEME_PRESETS } from "../theme/theme-presets";
import { DEFAULT_BACKGROUND_MODE } from "../theme/theme-background";
import { DEFAULT_THEME_VISUALS, restoreThemeVisuals } from "../theme/theme-visuals";
import { DEFAULT_CUSTOM_THEME } from "../theme/custom-theme";
import { DEFAULT_THEME_SCHEDULE } from "../theme/theme-schedule";
import { DEFAULT_SIDEBAR, restoreSidebar } from "../interface/sidebar";
import { DEFAULT_PRESENTATION, restorePresentation } from "../interface/presentation";
import { DEFAULT_INTERFACE, restoreInterface } from "../interface/interface";
import { exactRecord, isRecord } from "../../shared/validation";

export const DEFAULT_SPLASH_PREFERENCES: Readonly<SplashPreferences> = Object.freeze({ splashSize: DEFAULT_SPLASH_SIZE, splashImage: null, splashBackgroundMode: DEFAULT_SPLASH_BACKGROUND_MODE, splashBackgroundColor: DEFAULT_SPLASH_BACKGROUND_COLOR, splashBackgroundImage: null, splashGifSpeed: DEFAULT_SPLASH_GIF_SPEED, splashGifRepetition: DEFAULT_SPLASH_GIF_REPETITION, showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: false });
export const DEFAULT_APPEARANCE: Appearance = { presentation: DEFAULT_PRESENTATION, typography: DEFAULT_INTERFACE, sidebar: DEFAULT_SIDEBAR, language: "en", theme: "dark", themeSchedule: DEFAULT_THEME_SCHEDULE, customTheme: DEFAULT_CUSTOM_THEME, visuals: DEFAULT_THEME_VISUALS, backgroundImage: null, backgroundMode: DEFAULT_BACKGROUND_MODE, themePresets: EMPTY_THEME_PRESETS, highContrast: false, showTaskbar: false, ...DEFAULT_SPLASH_PREFERENCES };

export function restoreAppearance(value: unknown): Appearance | null {
  if (isAppearance(value)) return value;
  if (!isRecord(value)) return null;

  const missing = APPEARANCE_FIELDS.filter((field) => !Object.hasOwn(value, field));
  if (missing.some((field) => field !== "splashSize" && field !== "splashImage" && field !== "splashBackgroundMode" && field !== "splashBackgroundColor" && field !== "splashBackgroundImage" && field !== "splashGifSpeed" && field !== "splashGifRepetition" && field !== "presentation" && field !== "sidebar" && field !== "typography" && field !== "playSplashGif" && field !== "themeSchedule" && field !== "customTheme" && field !== "visuals" && field !== "backgroundImage" && field !== "backgroundMode" && field !== "themePresets" && field !== "highContrast") || !exactRecord(value, APPEARANCE_FIELDS.filter((field) => !missing.includes(field)))) return null;
  if ((value.theme === "scheduled" && missing.includes("themeSchedule")) || (value.theme === "custom" && missing.includes("customTheme"))) return null;

  const customTheme = exactRecord(value.customTheme, ["base"]) ? { ...value.customTheme, colors: DEFAULT_CUSTOM_THEME.colors } : value.customTheme;
  const visuals = Object.hasOwn(value, "visuals") ? restoreThemeVisuals(value.visuals) : DEFAULT_THEME_VISUALS;
  const typography = Object.hasOwn(value, "typography") ? restoreInterface(value.typography) : DEFAULT_INTERFACE;
  const presentation = Object.hasOwn(value, "presentation") ? restorePresentation(value.presentation) : DEFAULT_PRESENTATION;
  const sidebar = Object.hasOwn(value, "sidebar") ? restoreSidebar(value.sidebar) : DEFAULT_SIDEBAR;

  const restored = { splashGifRepetition: DEFAULT_SPLASH_PREFERENCES.splashGifRepetition, splashGifSpeed: DEFAULT_SPLASH_PREFERENCES.splashGifSpeed, splashBackgroundImage: DEFAULT_SPLASH_PREFERENCES.splashBackgroundImage, splashBackgroundColor: DEFAULT_SPLASH_PREFERENCES.splashBackgroundColor, splashBackgroundMode: DEFAULT_SPLASH_PREFERENCES.splashBackgroundMode, splashImage: DEFAULT_SPLASH_PREFERENCES.splashImage, splashSize: DEFAULT_SPLASH_PREFERENCES.splashSize, playSplashGif: DEFAULT_SPLASH_PREFERENCES.playSplashGif, themeSchedule: DEFAULT_THEME_SCHEDULE, customTheme: DEFAULT_CUSTOM_THEME, backgroundImage: null, backgroundMode: DEFAULT_BACKGROUND_MODE, themePresets: EMPTY_THEME_PRESETS, highContrast: false, ...value, visuals, typography, sidebar, presentation, ...(Object.hasOwn(value, "customTheme") ? { customTheme } : {}) };
  return isAppearance(restored) ? restored : null;
}
