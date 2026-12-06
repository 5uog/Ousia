/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTINGS_CATEGORIES } from "../ui/settings-categories";
import type { SettingsCategory } from "../ui/settings-categories";
import { PAGES, isPage } from "../ui/navigation-pages";
import type { Page } from "../ui/navigation-pages";
import { exactRecord, isRecord } from "../shared/validation";
import type { ParameterlessMessageId } from "../shared/messages/types";

const DEFAULT_SIDEBAR_WIDTH = 292;
export const SIDEBAR_WIDTH = Object.freeze({ initial: DEFAULT_SIDEBAR_WIDTH, choices: [240, DEFAULT_SIDEBAR_WIDTH, 360] as const, minimum: 1, step: 1 });
export const SIDEBAR_LOCATION = { category: "interface", section: "sidebar" } as const;

export const SIDEBAR_PLACEMENTS = ["left", "right"] as const;
export type SidebarPlacement = (typeof SIDEBAR_PLACEMENTS)[number];

export function isSidebarPlacement(value: unknown): value is SidebarPlacement {
  return SIDEBAR_PLACEMENTS.some((placement) => placement === value);
}

export const SIDEBAR_MODES = ["labels", "icons"] as const;
export type SidebarMode = (typeof SIDEBAR_MODES)[number];

export function isSidebarMode(value: unknown): value is SidebarMode {
  return SIDEBAR_MODES.some((mode) => mode === value);
}

export const DEFAULT_PAGE_ORDER: readonly Page[] = Object.freeze(PAGES.map(({ id }) => id));

export function isPageOrder(value: unknown): value is readonly Page[] {
  return Array.isArray(value) && value.length === DEFAULT_PAGE_ORDER.length && value.every(isPage) && new Set(value).size === value.length;
}

export function restorePageOrder(value: readonly unknown[]): readonly Page[] {
  return [...new Set([...value.filter(isPage), ...DEFAULT_PAGE_ORDER])];
}

export function moveSidebarItem<T>(items: readonly T[], item: T, destination: number): readonly T[] {
  const origin = items.indexOf(item);
  if (origin < 0 || !Number.isInteger(destination) || destination < 0 || destination >= items.length || origin === destination) return items;

  const reordered = [...items];
  reordered.splice(origin, 1);
  reordered.splice(destination, 0, item);
  return reordered;
}

export const EMPTY_HIDDEN_PAGES: readonly Page[] = Object.freeze([]);

export function isHideablePage(value: unknown): value is Page {
  return isPage(value) && value !== "settings";
}

export function isHiddenPages(value: unknown): value is readonly Page[] {
  return Array.isArray(value) && value.every(isHideablePage) && new Set(value).size === value.length;
}

export function visiblePages(values: SidebarValues): readonly Page[] {
  return values.order.filter((page) => !isHideablePage(page) || !values.hidden.includes(page));
}

export type FavoriteId = Page | `settings:${SettingsCategory}`;
export const FAVORITE_DESTINATIONS = [...PAGES.map(({ id, label, icon }) => ({ id, label, icon, intent: id })), ...SETTINGS_CATEGORIES.map(({ id, label }) => ({
    id: `settings:${id}` as const,
    label,
    icon: "settings" as const,
    intent: { page: "settings" as const, category: id }
  }))];
export const EMPTY_FAVORITES: readonly FavoriteId[] = Object.freeze([]);

export function isFavoriteId(value: unknown): value is FavoriteId {
  return FAVORITE_DESTINATIONS.some(({ id }) => id === value);
}

export function isFavorites(value: unknown): value is readonly FavoriteId[] {
  return Array.isArray(value) && value.every(isFavoriteId) && new Set(value).size === value.length;
}

export interface SidebarValues {
  favorites: readonly FavoriteId[];
  hidden: readonly Page[];
  order: readonly Page[];
  autoCollapse: boolean;
  mode: SidebarMode;
  width: number;
  placement: SidebarPlacement;
}

export const SIDEBAR_FIELDS = ["width", "placement", "mode", "autoCollapse", "order", "hidden", "favorites"] as const satisfies readonly (keyof SidebarValues)[];
export type SidebarField = (typeof SIDEBAR_FIELDS)[number];
export const DEFAULT_SIDEBAR: Readonly<SidebarValues> = Object.freeze({ width: SIDEBAR_WIDTH.initial, favorites: EMPTY_FAVORITES, hidden: EMPTY_HIDDEN_PAGES, order: DEFAULT_PAGE_ORDER, autoCollapse: false, mode: "labels", placement: "left" });
export const SIDEBAR_LABELS = { width: "ui.sidebar.width", placement: "ui.sidebar.placement", mode: "ui.sidebar.mode", autoCollapse: "ui.sidebar.autoCollapse", order: "ui.sidebar.order", hidden: "ui.sidebar.hidden", favorites: "ui.sidebar.favorites" } as const satisfies Record<SidebarField, ParameterlessMessageId>;

export function isSidebarWidth(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value >= SIDEBAR_WIDTH.minimum;
}

export function isSidebarValues(value: unknown): value is SidebarValues {
  return exactRecord(value, SIDEBAR_FIELDS) && isSidebarWidth(value.width) && isFavorites(value.favorites) && isHiddenPages(value.hidden) && isPageOrder(value.order) && typeof value.autoCollapse === "boolean" && isSidebarMode(value.mode) && !(value.mode === "icons" && value.autoCollapse) && isSidebarPlacement(value.placement);
}

export function restoreSidebar(value: unknown): SidebarValues | null {
  if (!isRecord(value)) return null;

  const restored = { ...DEFAULT_SIDEBAR, ...value, ...(Array.isArray(value.order) ? { order: restorePageOrder(value.order) } : {}), ...(Array.isArray(value.hidden) ? {
    hidden: [...new Set(value.hidden.filter(isHideablePage))]
  } : {}), ...(Array.isArray(value.favorites) ? {
    favorites: [...new Set(value.favorites.filter(isFavoriteId))]
  } : {}) };
  if (restored.mode === "icons" && restored.autoCollapse === true) restored.autoCollapse = false;

  return isSidebarValues(restored) ? restored : null;
}

export function sameSidebarItems(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((item, index) => item === right[index]);
}

export function sameSidebarField(left: SidebarValues, right: SidebarValues, field: SidebarField): boolean {
  if (field === "favorites") return sameSidebarItems(left.favorites, right.favorites);
  if (field === "hidden") return left.hidden.length === right.hidden.length && left.hidden.every((page) => right.hidden.includes(page));
  if (field === "order") return sameSidebarItems(left.order, right.order);
  return left[field] === right[field];
}

export function sameSidebar(left: SidebarValues, right: SidebarValues): boolean {
  return SIDEBAR_FIELDS.every((field) => sameSidebarField(left, right, field));
}

export type SidebarObservation = Readonly<{
  [K in SidebarField]: K extends "width" ? number | false | null : K extends "mode" ? boolean | null : boolean
}>;

export function isSidebarObservation(value: unknown): value is SidebarObservation {
  return exactRecord(value, SIDEBAR_FIELDS) && SIDEBAR_FIELDS.every((field) => {
    if (field === "width") return value[field] === null || value[field] === false || isSidebarWidth(value[field]);
    if (field === "mode") return value[field] === null || typeof value[field] === "boolean";
    return typeof value[field] === "boolean";
  });
}
