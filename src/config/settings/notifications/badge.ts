/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { SETTING_KEYS } from "../../storage/paths";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export const BADGE_LOCATION = { category: "notifications", section: "badge" } as const;
export const BADGE_FIELDS = {
  visible: { label: "ui.notifications.badge.visible", help: "ui.notifications.badge.visible.help", target: "notification-badge-visible" }
} as const;

export type BadgePreferences = Readonly<{
  visible: boolean
}>;
export type BadgeSnapshot = StoredSetting<BadgePreferences>;
export type BadgeChange = Readonly<{
  expectedRevision: number;
  value: BadgePreferences
}>;

export function isBadgePreferences(value: unknown): value is BadgePreferences {
  return exactRecord(value, Object.keys(BADGE_FIELDS)) && typeof value.visible === "boolean";
}

export function isBadgeChange(value: unknown): value is BadgeChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isBadgePreferences(value.value);
}

export const DEFAULT_BADGE: BadgePreferences = Object.freeze({ visible: true });
export const BADGE_PREFERENCES: SettingDefinition<BadgePreferences> = Object.freeze<SettingDefinition<BadgePreferences>>({
  key: SETTING_KEYS.badgePreferences,
  defaultValue: DEFAULT_BADGE,
  version: 1,
  location: BADGE_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isBadgePreferences,
  restore: (value) => isBadgePreferences(value) ? { ok: true, value } : { ok: false },
  migrate: () => ({ ok: false })
});

export const INITIAL_BADGE: BadgeSnapshot = Object.freeze({ version: BADGE_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_BADGE });
