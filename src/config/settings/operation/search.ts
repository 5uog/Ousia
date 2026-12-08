/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export const SEARCH_SCOPES = ["pages", "settings", "history"] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];
export const SEARCH_SCOPE_LABELS = { pages: "ui.search.scope.pages", settings: "ui.search.scope.settings", history: "ui.search.scope.history" } as const;
export const SEARCH_LOCATION = { category: "operation", section: "search" } as const;
export const SEARCH_TARGET_IDS = { scope: "search-scope", history: "search-history" } as const;
export type SearchPreferences = Readonly<{
  scopes: readonly SearchScope[];
  saveHistory: boolean
}>;
export type SearchStoredValue = SearchPreferences & Readonly<{ history: readonly string[] }>;
export type SearchSnapshot = StoredSetting<SearchStoredValue>;
export type SearchHistoryChange = Readonly<{ expectedRevision: number; query: string | null }>;

export type SearchChange = Readonly<{
  expectedRevision: number;
  value: SearchPreferences
}>;

function isSearchScopes(value: unknown): value is readonly SearchScope[] {
  return Array.isArray(value) && value.every((scope) => SEARCH_SCOPES.some((candidate) => candidate === scope)) && new Set(value).size === value.length;
}

export function isSearchPreferences(value: unknown): value is SearchPreferences {
  return exactRecord(value, ["scopes", "saveHistory"]) && isSearchScopes(value.scopes) && typeof value.saveHistory === "boolean";
}

export function isSearchChange(value: unknown): value is SearchChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isSearchPreferences(value.value);
}

export function isSearchHistoryChange(value: unknown): value is SearchHistoryChange {
  return exactRecord(value, ["expectedRevision", "query"]) && isNonnegativeInteger(value.expectedRevision) && (value.query === null || typeof value.query === "string" && value.query.trim().length > 0);
}

function isSearchStoredValue(value: unknown): value is SearchStoredValue {
  if (!exactRecord(value, ["scopes", "saveHistory", "history"])) return false;

  const { history, ...preferences } = value;
  return isSearchPreferences(preferences) && Array.isArray(history) && history.every((query) => typeof query === "string" && query.trim() === query && query.length > 0) && new Set(history).size === history.length && (preferences.saveHistory || history.length === 0);
}

export function searchPreferences(value: SearchStoredValue): SearchPreferences {
  const { history: _history, ...preferences } = value;
  return preferences;
}

export const SEARCH_PREFERENCES: SettingDefinition<SearchStoredValue> = Object.freeze<SettingDefinition<SearchStoredValue>>({
  key: SETTING_KEYS.searchPreferences,
  defaultValue: { scopes: ["pages", "settings"], saveHistory: false, history: [] },
  version: 2,
  location: SEARCH_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isSearchStoredValue,
  restore: (value) => isSearchStoredValue(value) ? { ok: true, value } : { ok: false },
  migrate: (version, value) => version === 1 && exactRecord(value, ["scopes"]) && isSearchScopes(value.scopes) ? { ok: true, value: { scopes: value.scopes, saveHistory: false, history: [] } } : { ok: false }
});

export const INITIAL_SEARCH_PREFERENCES: SearchSnapshot = Object.freeze({ version: SEARCH_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: SEARCH_PREFERENCES.defaultValue });
