/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isReleaseVersion, UPDATE_CHANNELS } from "./release";
import type { UpdateChannel } from "./release";
import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import type { SettingDefinition } from "../definition";

export const UPDATE_INTERVALS = ["startup", "daily", "weekly"] as const;
export type UpdateInterval = (typeof UPDATE_INTERVALS)[number];
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;
const WEEK_DAYS = 7;
export const UPDATE_INTERVAL_MS = { startup: null, daily: DAY_MS, weekly: WEEK_DAYS * DAY_MS } as const satisfies Record<UpdateInterval, number | null>;
export const UPDATE_BACKOFF_MS = HOUR_MS;
export const UPDATE_INTERVAL_LABELS = { startup: "ui.updates.interval.startup", daily: "ui.updates.interval.daily", weekly: "ui.updates.interval.weekly" } as const;
export type UpdatePreferences = Readonly<{ automaticCheck: boolean; interval: UpdateInterval; channel: UpdateChannel; deferredVersion: string | null; automaticDownload: boolean; automaticNotes: boolean }>;
export type UpdatePreferenceChange = Readonly<{ expectedRevision: number; value: UpdatePreferences }>;
export const DEFAULT_UPDATE_PREFERENCES: UpdatePreferences = Object.freeze({ automaticCheck: false, interval: "daily", channel: "rc", deferredVersion: null, automaticDownload: false, automaticNotes: true });

export function isUpdatePreferences(value: unknown): value is UpdatePreferences {
  return exactRecord(value, ["automaticCheck", "interval", "channel", "deferredVersion", "automaticDownload", "automaticNotes"]) && typeof value.automaticCheck === "boolean" && UPDATE_INTERVALS.some((interval) => interval === value.interval) && UPDATE_CHANNELS.some((channel) => channel === value.channel) && (value.deferredVersion === null || isReleaseVersion(value.deferredVersion)) && typeof value.automaticDownload === "boolean" && typeof value.automaticNotes === "boolean";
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

export const UPDATE_LABELS = { automaticCheck: "ui.updates.automaticCheck", interval: "ui.updates.interval", channel: "ui.updates.channel", deferredVersion: "ui.updates.defer", automaticDownload: "ui.updates.automaticDownload", automaticNotes: "ui.updates.automaticNotes" } as const;
export const UPDATE_CHANNEL_LABELS = { stable: "ui.updates.channel.stable", rc: "ui.updates.channel.rc" } as const;
export const updateTarget = (key: keyof UpdatePreferences) => `update-${key}`;
