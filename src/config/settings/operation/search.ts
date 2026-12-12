/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export const SEARCH_SCOPE_LABELS = { pages: "ui.search.scope.pages", settings: "ui.search.scope.settings", history: "ui.search.scope.history" } as const;
export type SearchScope = keyof typeof SEARCH_SCOPE_LABELS;
export const SEARCH_SCOPES = Object.freeze(Object.keys(SEARCH_SCOPE_LABELS) as SearchScope[]);
export const SEARCH_LOCATION = { category: "operation", section: "search" } as const;
export const SEARCH_FIELDS = {
  scope: { target: "search-scope", label: "ui.search.scope", help: "ui.search.scope.help" },
  history: { target: "search-history", label: "ui.search.history", help: "ui.search.history.help" },
  limit: { target: "search-limit", label: "ui.search.limit", help: "ui.search.limit.help" },
  mode: { target: "search-mode", label: "ui.search.mode", help: "ui.search.mode.help" }
} as const;
export const SEARCH_FIELD_IDS = Object.freeze(Object.keys(SEARCH_FIELDS) as (keyof typeof SEARCH_FIELDS)[]);
export const SEARCH_MODE_LABELS = { exact: "ui.search.mode.exact", partial: "ui.search.mode.partial", fuzzy: "ui.search.mode.fuzzy" } as const;
export type SearchMode = keyof typeof SEARCH_MODE_LABELS;
export const SEARCH_MODES = Object.freeze(Object.keys(SEARCH_MODE_LABELS) as SearchMode[]);

export type SearchPreferences = Readonly<{
  scopes: readonly SearchScope[];
  saveHistory: boolean;
  limit: number | null;
  mode: SearchMode
}>;
export type SearchStoredValue = SearchPreferences & Readonly<{
  history: readonly string[]
}>;
export type SearchSnapshot = StoredSetting<SearchStoredValue> & Readonly<{
  preferencesRevision: number;
  historyEpoch: number;
  effectiveRevision: number | null
}>;
export type SearchHistoryChange = Readonly<{
  expectedRevision: number;
  query: string | null
}>;

export type SearchChange = Readonly<{
  expectedRevision: number;
  value: SearchPreferences
}>;

function isSearchScopes(value: unknown): value is readonly SearchScope[] {
  return Array.isArray(value) && Array.from(value).every((scope) => SEARCH_SCOPES.some((candidate) => candidate === scope)) && new Set(value).size === value.length;
}

export const SEARCH_RESULT_LIMIT = Object.freeze({ minimum: 1, step: 1 });

export function isSearchLimit(value: unknown): value is number | null {
  return value === null || isNonnegativeInteger(value) && value >= SEARCH_RESULT_LIMIT.minimum;
}

export function isSearchPreferences(value: unknown): value is SearchPreferences {
  return exactRecord(value, ["scopes", "saveHistory", "limit", "mode"]) && isSearchScopes(value.scopes) && typeof value.saveHistory === "boolean" && isSearchLimit(value.limit) && SEARCH_MODES.some((mode) => mode === value.mode);
}

export function isSearchChange(value: unknown): value is SearchChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isSearchPreferences(value.value);
}

export function isSearchHistoryChange(value: unknown): value is SearchHistoryChange {
  return exactRecord(value, ["expectedRevision", "query"]) && isNonnegativeInteger(value.expectedRevision) && (value.query === null || typeof value.query === "string" && value.query.trim().length > 0);
}

function isSearchStoredValue(value: unknown): value is SearchStoredValue {
  if (!exactRecord(value, ["scopes", "saveHistory", "history", "limit", "mode"])) return false;

  const { history, ...preferences } = value;
  return isSearchPreferences(preferences) && Array.isArray(history) && Array.from(history).every((query) => typeof query === "string" && query.trim() === query && query.length > 0) && new Set(history).size === history.length && (preferences.saveHistory || history.length === 0);
}

export function searchPreferences(value: SearchStoredValue): SearchPreferences {
  const { history: _history, ...preferences } = value;
  return preferences;
}

export const DEFAULT_SEARCH_PREFERENCES: SearchStoredValue = Object.freeze({
  scopes: ["pages", "settings"] as const,
  saveHistory: false,
  history: [],
  limit: null,
  mode: "partial"
});

export const SEARCH_PREFERENCES: SettingDefinition<SearchStoredValue> = Object.freeze<SettingDefinition<SearchStoredValue>>({
  key: SETTING_KEYS.searchPreferences,
  defaultValue: DEFAULT_SEARCH_PREFERENCES,
  version: 4,
  location: SEARCH_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isSearchStoredValue,
  restore: (value) => isSearchStoredValue(value) ? { ok: true, value } : { ok: false },
  migrate: (version, value) => {
    if (version === 1 && exactRecord(value, ["scopes"]) && isSearchScopes(value.scopes)) return {
      ok: true,
      value: { ...DEFAULT_SEARCH_PREFERENCES, scopes: value.scopes }
    };
    if (version === 2 && exactRecord(value, ["scopes", "saveHistory", "history"])) {
      const migrated = { ...value, limit: DEFAULT_SEARCH_PREFERENCES.limit, mode: DEFAULT_SEARCH_PREFERENCES.mode };
      if (isSearchStoredValue(migrated)) return { ok: true, value: migrated };
    }
    if (version === 3 && exactRecord(value, ["scopes", "saveHistory", "history", "limit"])) {
      const migrated = { ...value, mode: DEFAULT_SEARCH_PREFERENCES.mode };
      if (isSearchStoredValue(migrated)) return { ok: true, value: migrated };
    }
    return { ok: false };
  }
});

export const INITIAL_SEARCH_PREFERENCES: SearchSnapshot = Object.freeze({ version: SEARCH_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: SEARCH_PREFERENCES.defaultValue, preferencesRevision: INITIAL_SETTING_REVISION, historyEpoch: INITIAL_SETTING_REVISION, effectiveRevision: null });
