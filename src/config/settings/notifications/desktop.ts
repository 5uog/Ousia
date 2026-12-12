/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { JobOutcome } from "../../jobs/schemas/contract";
import type { Page } from "../../ui/navigation/navigation-pages";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { isLocalTime, isLocalTimeWithin } from "../../shared/local-time";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export const NOTIFICATION_LOCATION = { category: "notifications", section: "desktop" } as const;
export const NOTIFICATION_FIELDS = {
  enabled: { target: "notification-enabled", label: "ui.notifications.enabled", help: "ui.notifications.enabled.help" },
  completed: { target: "notification-completed", label: "ui.notifications.completed", help: "ui.notifications.completed.help" },
  failed: { target: "notification-failed", label: "ui.notifications.failed", help: "ui.notifications.failed.help" },
  quietHours: { target: "notification-quiet-hours", label: "ui.notifications.quietHours", help: "ui.notifications.quietHours.help", startLabel: "ui.notifications.quietHours.start", endLabel: "ui.notifications.quietHours.end" }
} as const;
export const NOTIFICATION_SWITCHES = ["enabled", "completed", "failed"] as const;
export const NOTIFICATION_SWITCH_LOGS = {
  enabled: { enabled: "log.notifications.enabled.enabled", disabled: "log.notifications.enabled.disabled" },
  completed: { enabled: "log.notifications.completed.enabled", disabled: "log.notifications.completed.disabled" },
  failed: { enabled: "log.notifications.failed.enabled", disabled: "log.notifications.failed.disabled" }
} as const;
export const NOTIFICATION_CONTENT = { completed: "ui.notifications.job.completed", failed: "ui.notifications.job.failed" } as const satisfies Record<JobOutcome, ParameterlessMessageId>;
export const NOTIFICATION_DESTINATIONS = { completed: "jobs", failed: "logs" } as const satisfies Record<JobOutcome, Page>;
export const NOTIFICATION_SILENT = true;
export const NOTIFICATION_UNSUPPORTED_HELP = "ui.notifications.unsupported";

export type QuietHours = Readonly<{
  start: string;
  end: string
}>;
export type NotificationPreferences = Readonly<{
  enabled: boolean;
  completed: boolean;
  failed: boolean;
  quietHours: QuietHours | null
}>;
export type NotificationChange = Readonly<{
  expectedRevision: number;
  value: NotificationPreferences
}>;
export type NotificationSnapshot = StoredSetting<NotificationPreferences> & Readonly<{
  supported: boolean
}>;

export const DEFAULT_QUIET_HOURS: QuietHours = Object.freeze({ start: "22:00", end: "07:00" });
export const DEFAULT_NOTIFICATIONS: NotificationPreferences = Object.freeze({ enabled: false, completed: true, failed: true, quietHours: null });

export function isQuietHours(value: unknown): value is QuietHours {
  return exactRecord(value, ["start", "end"]) && isLocalTime(value.start) && isLocalTime(value.end) && value.start !== value.end;
}

export function isNotificationPreferences(value: unknown): value is NotificationPreferences {
  return exactRecord(value, Object.keys(NOTIFICATION_FIELDS)) && NOTIFICATION_SWITCHES.every((field) => typeof value[field] === "boolean") && (value.quietHours === null || isQuietHours(value.quietHours));
}

export function isNotificationChange(value: unknown): value is NotificationChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isNotificationPreferences(value.value);
}

export function sameQuietHours(left: QuietHours | null, right: QuietHours | null): boolean {
  return left === right || left !== null && right !== null && left.start === right.start && left.end === right.end;
}

export function notificationAllowed(value: NotificationPreferences, outcome: JobOutcome, now: Date): boolean {
  return value.enabled && value[outcome] && (value.quietHours === null || !isLocalTimeWithin(value.quietHours.start, value.quietHours.end, now));
}

export const NOTIFICATION_PREFERENCES: SettingDefinition<NotificationPreferences> = Object.freeze<SettingDefinition<NotificationPreferences>>({
  key: SETTING_KEYS.notificationPreferences,
  defaultValue: DEFAULT_NOTIFICATIONS,
  version: 4,
  location: NOTIFICATION_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isNotificationPreferences,
  restore: (value) => isNotificationPreferences(value) ? { ok: true, value } : { ok: false },
  migrate: (version, value) => {
    if (version === 1 && exactRecord(value, ["enabled"]) && typeof value.enabled === "boolean") return {
      ok: true,
      value: { ...DEFAULT_NOTIFICATIONS, enabled: value.enabled }
    };
    if (version === 2 && exactRecord(value, ["enabled", "completed"]) && typeof value.enabled === "boolean" && typeof value.completed === "boolean") return {
      ok: true,
      value: { ...DEFAULT_NOTIFICATIONS, enabled: value.enabled, completed: value.completed }
    };
    if (version === 3 && exactRecord(value, ["enabled", "completed", "failed"]) && typeof value.enabled === "boolean" && typeof value.completed === "boolean" && typeof value.failed === "boolean") return {
      ok: true,
      value: { ...DEFAULT_NOTIFICATIONS, enabled: value.enabled, completed: value.completed, failed: value.failed }
    };

    return { ok: false };
  }
});

export const INITIAL_NOTIFICATIONS: NotificationSnapshot = Object.freeze({ version: NOTIFICATION_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_NOTIFICATIONS, supported: false });
