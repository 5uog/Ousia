/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { MILLISECONDS_PER_HOUR, MILLISECONDS_PER_DAY } from "../../../constants/units";

import manifest from "../../../../package.json";
import { isReleaseVersion, releaseChannel, UPDATE_CHANNELS } from "./release";
import type { UpdateChannel } from "./release";
import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import type { SettingDefinition } from "../definition";

export const UPDATE_INTERVALS = ["startup", "daily", "weekly"] as const;
export type UpdateInterval = (typeof UPDATE_INTERVALS)[number];
const WEEK_DAYS = 7;
export const UPDATE_INTERVAL_MS = { startup: null, daily: MILLISECONDS_PER_DAY, weekly: WEEK_DAYS * MILLISECONDS_PER_DAY } as const satisfies Record<UpdateInterval, number | null>;
export const UPDATE_BACKOFF_MS = MILLISECONDS_PER_HOUR;
export const UPDATE_INTERVAL_LABELS = { startup: "ui.updates.interval.startup", daily: "ui.updates.interval.daily", weekly: "ui.updates.interval.weekly" } as const;
export const UPDATE_APPLY_TIMINGS = ["manual", "restart"] as const;
export type UpdateApplyTiming = (typeof UPDATE_APPLY_TIMINGS)[number];
export const UPDATE_APPLY_TIMING_LABELS = { manual: "ui.updates.applyTiming.manual", restart: "ui.updates.applyTiming.restart" } as const;
export type UpdatePreferences = Readonly<{
  automaticCheck: boolean;
  interval: UpdateInterval;
  channel: UpdateChannel;
  deferredVersion: string | null;
  automaticInstall: boolean;
  backupBeforeUpdate: boolean;
  applyTiming: UpdateApplyTiming;
  automaticNotes: boolean
}>;
export type UpdatePreferenceChange = Readonly<{
  expectedRevision: number;
  value: UpdatePreferences
}>;
export const DEFAULT_UPDATE_PREFERENCES: UpdatePreferences = Object.freeze({ automaticCheck: false, interval: "daily", channel: releaseChannel(manifest.version) === "rc" ? "all" : "stable", deferredVersion: null, automaticInstall: false, backupBeforeUpdate: true, applyTiming: "restart", automaticNotes: true });

type LegacyUpdatePreferences = Omit<UpdatePreferences, "automaticInstall"> & {
  automaticDownload: boolean
};
type BackupUpdatePreferences = Omit<LegacyUpdatePreferences, "applyTiming">;
type PreviousUpdatePreferences = Omit<BackupUpdatePreferences, "backupBeforeUpdate">;

function migrateChannel(channel: UpdateChannel): UpdateChannel {
  return channel === "rc" ? "all" : channel;
}

function validUpdateFields(value: Record<string, unknown>): boolean {
  return typeof value.automaticCheck === "boolean" && UPDATE_INTERVALS.some((interval) => interval === value.interval) && UPDATE_CHANNELS.some((channel) => channel === value.channel) && (value.deferredVersion === null || isReleaseVersion(value.deferredVersion)) && typeof value.automaticNotes === "boolean";
}

function isPreviousUpdatePreferences(value: unknown): value is PreviousUpdatePreferences {
  return exactRecord(value, ["automaticCheck", "interval", "channel", "deferredVersion", "automaticDownload", "automaticNotes"]) && validUpdateFields(value) && typeof value.automaticDownload === "boolean";
}

function isBackupUpdatePreferences(value: unknown): value is BackupUpdatePreferences {
  return exactRecord(value, ["automaticCheck", "interval", "channel", "deferredVersion", "automaticDownload", "automaticNotes", "backupBeforeUpdate"]) && validUpdateFields(value) && typeof value.automaticDownload === "boolean" && typeof value.backupBeforeUpdate === "boolean";
}

function isLegacyUpdatePreferences(value: unknown): value is LegacyUpdatePreferences {
  return exactRecord(value, ["automaticCheck", "interval", "channel", "deferredVersion", "automaticDownload", "automaticNotes", "backupBeforeUpdate", "applyTiming"]) && validUpdateFields(value) && typeof value.automaticDownload === "boolean" && typeof value.backupBeforeUpdate === "boolean" && UPDATE_APPLY_TIMINGS.some((timing) => timing === value.applyTiming);
}

function migrateInstall({ automaticDownload, ...value }: LegacyUpdatePreferences): UpdatePreferences {
  return { ...value, automaticInstall: automaticDownload && value.applyTiming === "restart" };
}

export function isUpdatePreferences(value: unknown): value is UpdatePreferences {
  return exactRecord(value, ["automaticCheck", "interval", "channel", "deferredVersion", "automaticInstall", "automaticNotes", "backupBeforeUpdate", "applyTiming"]) && validUpdateFields(value) && typeof value.automaticInstall === "boolean" && typeof value.backupBeforeUpdate === "boolean" && UPDATE_APPLY_TIMINGS.some((timing) => timing === value.applyTiming);
}

export function isUpdatePreferenceChange(value: unknown): value is UpdatePreferenceChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isUpdatePreferences(value.value);
}

export const UPDATE_PREFERENCES: SettingDefinition<UpdatePreferences> = Object.freeze<SettingDefinition<UpdatePreferences>>({
  key: SETTING_KEYS.updatePreferences,
  defaultValue: DEFAULT_UPDATE_PREFERENCES,
  version: 5,
  location: { category: "updates", section: "check" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isUpdatePreferences,
  restore: (value: unknown) => isUpdatePreferences(value) ? { ok: true as const, value } : { ok: false as const },
  migrate: (version, value) => {
    if (version === 1 && isPreviousUpdatePreferences(value)) return { ok: true, value: migrateInstall({ ...value, channel: migrateChannel(value.channel), backupBeforeUpdate: DEFAULT_UPDATE_PREFERENCES.backupBeforeUpdate, applyTiming: "manual" }) };
    if (version === 2 && isBackupUpdatePreferences(value)) return { ok: true, value: migrateInstall({ ...value, channel: migrateChannel(value.channel), applyTiming: "manual" }) };
    if ((version === 3 || version === 4) && isLegacyUpdatePreferences(value)) return { ok: true, value: migrateInstall({ ...value, channel: version === 3 ? migrateChannel(value.channel) : value.channel }) };
    return { ok: false };
  }
});

export const UPDATE_SETTINGS = {
  automaticCheck: { label: "ui.updates.automaticCheck", help: "ui.updates.automaticCheck.help", section: "check" },
  interval: { label: "ui.updates.interval", help: "ui.updates.interval.help", section: "check" },
  channel: { label: "ui.updates.channel", help: "ui.updates.channel.help", section: "check" },
  deferredVersion: { label: "ui.updates.defer", help: "ui.updates.defer.help", section: "check" },
  automaticInstall: { label: "ui.updates.automaticInstall", help: "ui.updates.automaticInstall.help", section: "apply" },
  applyTiming: { label: "ui.updates.applyTiming", help: "ui.updates.applyTiming.help", section: "apply" },
  backupBeforeUpdate: { label: "ui.updates.backupBeforeUpdate", help: "ui.updates.backupBeforeUpdate.help", section: "apply" },
  automaticNotes: { label: "ui.updates.automaticNotes", help: "ui.updates.automaticNotes.help", section: "release" }
} as const;
export const UPDATE_SETTING_IDS = Object.keys(UPDATE_SETTINGS) as (keyof UpdatePreferences)[];
export const UPDATE_CHANNEL_LABELS = { stable: "ui.updates.channel.stable", rc: "ui.updates.channel.rc", all: "ui.updates.channel.all" } as const;
export const updateTarget = (key: keyof UpdatePreferences) => `update-${key}`;
