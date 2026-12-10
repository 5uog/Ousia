/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LEVELS } from "../../event-stream/logging";
import type { Level } from "../../event-stream/logging";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { SETTING_KEYS } from "../../storage/paths";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export const BADGE_LOCATION = { category: "notifications", section: "badge" } as const;
export const BADGE_FIELDS = {
  visible: { label: "ui.notifications.badge.visible", help: "ui.notifications.badge.visible.help", target: "notification-badge-visible" },
  levels: { label: "ui.notifications.badge.levels", help: "ui.notifications.badge.levels.help", target: "notification-badge-levels" }
} as const;
export const BADGE_LEVEL_LOGS = {
  info: { included: "log.notifications.badge.info.included", excluded: "log.notifications.badge.info.excluded" },
  warning: { included: "log.notifications.badge.warning.included", excluded: "log.notifications.badge.warning.excluded" },
  error: { included: "log.notifications.badge.error.included", excluded: "log.notifications.badge.error.excluded" }
} as const;

export type BadgePreferences = Readonly<{
  visible: boolean;
  levels: readonly Level[]
}>;
export type BadgeSnapshot = StoredSetting<BadgePreferences>;
export type BadgeChange = Readonly<{
  expectedRevision: number;
  value: BadgePreferences
}>;

export function isBadgePreferences(value: unknown): value is BadgePreferences {
  return exactRecord(value, Object.keys(BADGE_FIELDS)) && typeof value.visible === "boolean" && Array.isArray(value.levels) && Array.from(value.levels).every((level) => LEVELS.some((candidate) => level === candidate)) && new Set(value.levels).size === value.levels.length;
}

export function isBadgeChange(value: unknown): value is BadgeChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isBadgePreferences(value.value);
}

export const DEFAULT_BADGE: BadgePreferences = Object.freeze({ visible: true, levels: LEVELS });
export const BADGE_PREFERENCES: SettingDefinition<BadgePreferences> = Object.freeze<SettingDefinition<BadgePreferences>>({
  key: SETTING_KEYS.badgePreferences,
  defaultValue: DEFAULT_BADGE,
  version: 2,
  location: BADGE_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isBadgePreferences,
  restore: (value) => isBadgePreferences(value) ? { ok: true, value } : { ok: false },
  migrate: (version, value) => version === 1 && exactRecord(value, ["visible"]) && typeof value.visible === "boolean" ? {
    ok: true,
    value: { ...DEFAULT_BADGE, visible: value.visible }
  } : { ok: false }
});

export const INITIAL_BADGE: BadgeSnapshot = Object.freeze({ version: BADGE_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_BADGE });
