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
export const SEARCH_TARGET_IDS = { scope: "search-scope" } as const;
export type SearchPreferences = Readonly<{
  scopes: readonly SearchScope[]
}>;
export type SearchChange = Readonly<{
  expectedRevision: number;
  value: SearchPreferences
}>;

function isSearchScopes(value: unknown): value is readonly SearchScope[] {
  return Array.isArray(value) && value.every((scope) => SEARCH_SCOPES.some((candidate) => candidate === scope)) && new Set(value).size === value.length;
}

export function isSearchPreferences(value: unknown): value is SearchPreferences {
  return exactRecord(value, ["scopes"]) && isSearchScopes(value.scopes);
}

export function isSearchChange(value: unknown): value is SearchChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isSearchPreferences(value.value);
}

export const SEARCH_PREFERENCES: SettingDefinition<SearchPreferences> = Object.freeze<SettingDefinition<SearchPreferences>>({
  key: SETTING_KEYS.searchPreferences,
  defaultValue: { scopes: ["pages", "settings"] },
  version: 1,
  location: SEARCH_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isSearchPreferences,
  restore: (value) => isSearchPreferences(value) ? { ok: true, value } : { ok: false },
  migrate: () => ({ ok: false })
});

export const INITIAL_SEARCH_PREFERENCES: StoredSetting<SearchPreferences> = Object.freeze({ version: SEARCH_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: SEARCH_PREFERENCES.defaultValue });
