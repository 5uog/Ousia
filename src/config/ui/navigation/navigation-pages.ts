/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ParameterlessMessageId } from "../../shared/messages/types";
import { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY, isSettingsCategory } from "./settings-categories";
import type { SettingsCategory } from "./settings-categories";
import { exactRecord } from "../../shared/validation";
import assets from "../../app/data/assets.json";

export const PAGES = [
  { id: "jobs", label: "ui.jobs", icon: "export" },
  { id: "logs", label: "ui.logs", icon: "logs" },
  { id: "settings", label: "ui.settings", icon: "settings" }
] as const satisfies readonly {
  id: string;
  label: ParameterlessMessageId;
  icon: keyof typeof assets
}[];
export type Page = (typeof PAGES)[number]["id"];

export const DEFAULT_PAGE: Page = "settings";
export const LOG_PAGE: Page = "logs";

export function isPage(value: unknown): value is Page {
  return PAGES.some(({ id }) => value === id);
}

export type NavigationDestination = Page | `settings:${SettingsCategory}`;
export const NAVIGATION_DESTINATIONS = [...PAGES.map(({ id, label, icon }) => ({ id, label, icon, intent: id })), ...SETTINGS_CATEGORIES.map(({ id, label }) => ({
  id: `settings:${id}` as const,
  label,
  icon: "settings" as const,
  intent: { page: "settings" as const, category: id }
}))];

export type NavigationState = Readonly<{
  page: Page;
  category: SettingsCategory
}>;

export function isNavigationDestination(value: unknown): value is NavigationDestination {
  return NAVIGATION_DESTINATIONS.some(({ id }) => id === value);
}

export function isNavigationState(value: unknown): value is NavigationState {
  return exactRecord(value, ["page", "category"]) && isPage(value.page) && isSettingsCategory(value.category);
}

export function initialNavigation(destination: NavigationDestination): NavigationState {
  const intent = NAVIGATION_DESTINATIONS.find(({ id }) => id === destination)?.intent ?? DEFAULT_PAGE;
  return typeof intent === "string" ? { page: intent, category: DEFAULT_SETTINGS_CATEGORY } : intent;
}

export function navigationDestination(state: NavigationState): NavigationDestination {
  return state.page === "settings" && state.category !== DEFAULT_SETTINGS_CATEGORY ? `settings:${state.category}` : state.page;
}
