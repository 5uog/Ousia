/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SOUND_LOCATION, SOUND_FIELDS } from "../../settings/notifications/sound";
import { BADGE_LOCATION, BADGE_FIELDS } from "../../settings/notifications/badge";
import { NOTIFICATION_LOCATION, NOTIFICATION_FIELDS } from "../../settings/notifications/desktop";
import { REGIONAL_CATEGORY, REGIONAL_FIELD_IDS, regionalLabel, regionalTarget } from "../../settings/regional/preferences";
import { SEARCH_LOCATION, SEARCH_FIELDS, SEARCH_FIELD_IDS } from "../../settings/operation/search";
import { GLOBAL_SHORTCUT, GLOBAL_SHORTCUT_TARGET } from "../../settings/operation/global-shortcut";
import { SHORTCUTS, SHORTCUTS_TARGET } from "../../settings/operation/shortcuts";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import { exactRecord } from "../../shared/validation";
import { SETTINGS_CATEGORIES, isSettingsCategory } from "./settings-categories";
import type { SettingsCategory } from "./settings-categories";
import { sidebarTarget } from "./sidebar";
import { SIDEBAR_FIELDS, SIDEBAR_LABELS, SIDEBAR_LOCATION } from "../../settings/interface/sidebar";
import { INTERFACE_FIELDS, INTERFACE_LABELS, INTERFACE_LOCATION } from "../../settings/interface/interface";
import { THEME_VISUAL_KEYS } from "../../settings/theme/theme-visuals";
import { THEME_COLOR_ROLES, themeColorTarget } from "../../settings/theme/theme-colors";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } from "../../settings/desktop/desktop";
import { PRESENTATION_FIELDS, PRESENTATION_LABELS, PRESENTATION_LOCATIONS, presentationTarget } from "../../settings/interface/presentation";
import { UPDATE_SETTINGS, UPDATE_SETTING_IDS, updateTarget } from "../../settings/updates/preferences";
import { isPage } from "./navigation-pages";
import type { Page } from "./navigation-pages";

export { PAGES, DEFAULT_PAGE, LOG_PAGE, isPage } from "./navigation-pages";
export type { Page } from "./navigation-pages";

export const NAVIGATION_SELECTION = Object.freeze({ offset: "--selection-offset", height: "--selection-height", attribute: "data-selection-indicator", selector: ".nav-link.active" });

export const UI_TARGETS = Object.freeze({ language: "interfaceLanguage", theme: "interfaceTheme", themeSchedule: "interfaceThemeSchedule", themePresets: "themePresets", themeBackground: "themeBackground", themeBackgroundMode: "themeBackgroundMode", themeBackgroundFrame: "themeBackgroundFrame", themeBackgroundPlay: "themeBackgroundPlay", highContrast: "themeHighContrast", themePresetName: "themePresetName", themeImport: "themeImport", themeExport: "themeExport", customTheme: "interfaceCustomTheme", showTaskbar: "applicationShowTaskbar", showTaskbarLabel: "applicationShowTaskbarLabel", showSplash: "applicationShowSplash", showSplashLabel: "applicationShowSplashLabel", playSplashGif: "applicationPlaySplashGif", playSplashGifLabel: "applicationPlaySplashGifLabel", splashMinimumSeconds: "applicationSplashMinimumSeconds", splashGifRepetition: "applicationSplashGifRepetition", splashGifSpeed: "applicationSplashGifSpeed", splashBackgroundImage: "applicationSplashBackgroundImage", splashBackgroundMode: "applicationSplashBackgroundMode", splashImage: "applicationSplashImage", splashZoom: "applicationSplashZoom", splashRotation: "applicationSplashRotation", splashSize: "applicationSplashSize", applicationIcon: "applicationIcon", animateIconLabel: "animateIconLabel", applicationIconLabel: "applicationIconLabel", iconZoom: "applicationIconZoom", iconRotation: "applicationIconRotation", settings: "settingsPage", logs: "logs", pageSearch: "pageSearchInput", pageSearchTrigger: "pageSearchTrigger", storage: "fileStorageLocation", jobs: "jobsPage", projectionInitial: "projectionInitial", projectionContribution: "projectionContribution", projectionRate: "projectionRate", projectionMonths: "projectionMonths", projectionCurrency: "projectionCurrency", projectionScale: "projectionScale", projectionSubmit: "projectionSubmit", updateDownloadProgress: "update-download-progress", restart: "applicationRestart", globalSearch: "globalSearchInput", globalResults: "globalSearchResults" });

export function settingsCategoryTarget(category: SettingsCategory): string {
  return `settings-category-${category}`;
}

export const SEARCH_TARGETS = [
  { page: "jobs", label: "ui.jobs", target: UI_TARGETS.jobs },
  { page: "settings", category: "general", label: "ui.language", target: UI_TARGETS.language },
  { page: "settings", category: "theme", label: "ui.theme", target: UI_TARGETS.theme },
  { page: "settings", category: "window", label: "ui.show_taskbar", target: UI_TARGETS.showTaskbar },
  { page: "settings", category: "splash", label: "ui.show_splash", target: UI_TARGETS.showSplash },
  { page: "settings", category: "splash", label: "ui.splash_minimum_seconds", target: UI_TARGETS.splashMinimumSeconds },
  { page: "settings", category: "splash", label: "ui.play_splash_gif", target: UI_TARGETS.playSplashGif },
  { page: "settings", category: "application-icon", label: "ui.icon", target: UI_TARGETS.applicationIcon },
  { page: "settings", category: "storage", label: "ui.storage.location", target: UI_TARGETS.storage },
  { page: "settings", category: "general", label: "ui.restart", target: UI_TARGETS.restart },
  { page: "logs", label: "ui.logs", target: UI_TARGETS.logs },
  { page: "jobs", label: "ui.jobs.initial", target: UI_TARGETS.projectionInitial },
  { page: "jobs", label: "ui.jobs.contribution", target: UI_TARGETS.projectionContribution },
  { page: "jobs", label: "ui.jobs.monthly_rate", target: UI_TARGETS.projectionRate },
  { page: "jobs", label: "ui.jobs.months", target: UI_TARGETS.projectionMonths },
  { page: "jobs", label: "ui.jobs.currency", target: UI_TARGETS.projectionCurrency },
  { page: "jobs", label: "ui.jobs.scale", target: UI_TARGETS.projectionScale },
  { page: "jobs", label: "ui.jobs.submit", target: UI_TARGETS.projectionSubmit },
  { page: "settings", category: "splash", label: "ui.splash.size", target: UI_TARGETS.splashSize },
  { page: "settings", category: "splash", label: "ui.splash.image", target: UI_TARGETS.splashImage },
  { page: "settings", category: "splash", label: "ui.splash.background", target: UI_TARGETS.splashBackgroundMode },
  { page: "settings", category: "splash", label: "ui.splash.background.imageLabel", target: UI_TARGETS.splashBackgroundImage },
  { page: "settings", category: "splash", label: "ui.splash.gifSpeed", target: UI_TARGETS.splashGifSpeed },
  { page: "settings", category: "splash", label: "ui.splash.gifRepetition", target: UI_TARGETS.splashGifRepetition },
  { page: "settings", category: "theme", label: "ui.theme.scheduled", target: UI_TARGETS.themeSchedule },
  { page: "settings", category: "theme", label: "ui.theme.custom", target: UI_TARGETS.customTheme },
  { page: "settings", category: "theme", label: "ui.theme.transfer.import", target: UI_TARGETS.themeImport },
  { page: "settings", category: "theme", label: "ui.theme.transfer.export", target: UI_TARGETS.themeExport },
  { page: "settings", category: "theme", label: "ui.theme.presets", target: UI_TARGETS.themePresets },
  { page: "settings", category: "theme", label: "ui.theme.background.image", target: UI_TARGETS.themeBackground },
  { page: "settings", category: "theme", label: "ui.theme.background.mode", target: UI_TARGETS.themeBackgroundMode },
  { page: "settings", category: "theme", label: "ui.theme.contrast", target: UI_TARGETS.highContrast },
  { page: "settings", label: "ui.settings", target: UI_TARGETS.settings },
  { page: "settings", category: SHORTCUTS.location.category, label: "ui.shortcuts.edit", target: SHORTCUTS_TARGET },
  { page: "settings", category: GLOBAL_SHORTCUT.location.category, label: "ui.shortcuts.global", target: GLOBAL_SHORTCUT_TARGET },
  ...UPDATE_SETTING_IDS.map((key) => ({ page: "settings" as const, category: "updates" as const, label: UPDATE_SETTINGS[key].label, target: updateTarget(key) })),
  ...SETTINGS_CATEGORIES.map(({ id, label }) => ({ page: "settings" as const, category: id, label, target: settingsCategoryTarget(id) })),
  ...SIDEBAR_FIELDS.map((key) => ({ page: "settings" as const, category: SIDEBAR_LOCATION.category, label: SIDEBAR_LABELS[key], target: sidebarTarget(key) })),
  ...PRESENTATION_FIELDS.map((key) => ({ page: "settings" as const, category: PRESENTATION_LOCATIONS[key].category, label: PRESENTATION_LABELS[key], target: presentationTarget(key) })),
  ...INTERFACE_FIELDS.map((key) => ({ page: "settings" as const, category: INTERFACE_LOCATION.category, label: INTERFACE_LABELS[key], target: key })),
  ...THEME_VISUAL_KEYS.map((key) => ({ page: "settings" as const, category: "theme" as const, label: `ui.theme.visual.${key}` as const, target: key })),
  ...THEME_COLOR_ROLES.map((role) => ({ page: "settings" as const, category: "theme" as const, label: `ui.theme.color.${role}` as const, target: themeColorTarget(role) })),
  ...DESKTOP_SETTING_IDS.map((key) => ({ page: "settings" as const, category: DESKTOP_SETTINGS[key].location.category, label: DESKTOP_SETTINGS[key].label, target: desktopSettingTarget(key) })),
  ...Object.values(BADGE_FIELDS).map(({ label, target }) => ({ page: "settings" as const, category: BADGE_LOCATION.category, label, target })),
  ...Object.values(SOUND_FIELDS).map(({ label, target }) => ({ page: "settings" as const, category: SOUND_LOCATION.category, label, target })),
  ...Object.values(NOTIFICATION_FIELDS).map(({ label, target }) => ({ page: "settings" as const, category: NOTIFICATION_LOCATION.category, label, target })),
  ...REGIONAL_FIELD_IDS.map((field) => ({ page: "settings" as const, category: REGIONAL_CATEGORY, label: regionalLabel(field), target: regionalTarget(field) })),
  ...SEARCH_FIELD_IDS.map((key) => ({ page: "settings" as const, category: SEARCH_LOCATION.category, label: SEARCH_FIELDS[key].label, target: SEARCH_FIELDS[key].target }))
] as const satisfies readonly {
  page: Page;
  category?: SettingsCategory;
  label: ParameterlessMessageId;
  target: string
}[];
export type SearchTarget = (typeof SEARCH_TARGETS)[number];

export type NavigationIntent = Page | Readonly<{
  page: "settings";
  category: SettingsCategory;
  observed?: true
}>;

export function isNavigationIntent(value: unknown): value is NavigationIntent {
  return isPage(value) || ((exactRecord(value, ["page", "category"]) || (exactRecord(value, ["page", "category", "observed"]) && value.observed === true)) && value.page === "settings" && isSettingsCategory(value.category));
}
