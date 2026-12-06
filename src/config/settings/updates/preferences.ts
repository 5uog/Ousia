/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import type { SettingDefinition } from "../definition";

export type UpdatePreferences = Readonly<{ automaticCheck: boolean }>;
export type UpdatePreferenceChange = Readonly<{ expectedRevision: number; value: UpdatePreferences }>;
export const DEFAULT_UPDATE_PREFERENCES: UpdatePreferences = Object.freeze({ automaticCheck: false });

export function isUpdatePreferences(value: unknown): value is UpdatePreferences {
  return exactRecord(value, ["automaticCheck"]) && typeof value.automaticCheck === "boolean";
}

export function isUpdatePreferenceChange(value: unknown): value is UpdatePreferenceChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isUpdatePreferences(value.value);
}

export const UPDATE_PREFERENCES: SettingDefinition<UpdatePreferences> = Object.freeze({
  key: SETTING_KEYS.updatePreferences,
  defaultValue: DEFAULT_UPDATE_PREFERENCES,
  version: 1,
  location: { category: "updates", section: "check" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isUpdatePreferences,
  restore: (value: unknown) => isUpdatePreferences(value) ? { ok: true as const, value } : { ok: false as const },
  migrate: () => ({ ok: false as const })
});

export const UPDATE_LABELS = { automaticCheck: "ui.updates.automaticCheck" } as const;
export const updateTarget = (key: keyof UpdatePreferences) => `update-${key}`;
