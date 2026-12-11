/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import sounds from "../../app/data/sounds.json";
import type { JobOutcome } from "../../jobs/contract";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { SETTING_KEYS } from "../../storage/paths";
import { INITIAL_SETTING_REVISION } from "../definition";
import type { SettingDefinition, StoredSetting } from "../definition";

export type SoundKind = keyof typeof sounds.sources;
export type SoundId = { [K in SoundKind]: keyof typeof sounds.sources[K] }[SoundKind];
export type SoundLabel = Extract<ParameterlessMessageId, `ui.notifications.sound.${string}`>;
export const SOUND_KINDS: readonly SoundKind[] = Object.freeze(Object.keys(sounds.sources) as SoundKind[]);
export const SOUND_NONE = "none";
export type SoundSelection = SoundId | typeof SOUND_NONE;

export const SOUND_LOCATION = { category: "notifications", section: "sound" } as const;
export const SOUND_FIELDS = {
  enabled: { target: "sound-enabled", label: "ui.notifications.sound.enabled", help: "ui.notifications.sound.enabled.help" },
  success: { target: "sound-success", label: "ui.notifications.sound.success", help: "ui.notifications.sound.selection.help" },
  error: { target: "sound-error", label: "ui.notifications.sound.error", help: "ui.notifications.sound.selection.help" },
  warning: { target: "sound-warning", label: "ui.notifications.sound.warning", help: "ui.notifications.sound.selection.help" },
  notification: { target: "sound-notification", label: "ui.notifications.sound.notification", help: "ui.notifications.sound.selection.help" }
} as const;
export const SOUND_SWITCH_LOGS = { enabled: "log.notifications.sound.enabled", disabled: "log.notifications.sound.disabled" } as const;
export const SOUND_JOB_KIND = { completed: "success", failed: "error" } as const satisfies Record<JobOutcome, SoundKind>;
export const SOUND_FULL_GAIN = 1;
export const SOUND_PLAYBACK_MODE = { event: "queue", preview: "replace" } as const;
export type SoundPlaybackMode = (typeof SOUND_PLAYBACK_MODE)[keyof typeof SOUND_PLAYBACK_MODE];
export const SOUND_DIAGNOSTIC_LIMIT = 2048;

export type SoundPreferences = Readonly<{
  enabled: boolean
} & Record<SoundKind, SoundSelection>>;
export type SoundSnapshot = StoredSetting<SoundPreferences>;
export type SoundChange = Readonly<{
  expectedRevision: number;
  value: SoundPreferences
}>;
export type SoundPlayback = Readonly<{
  id: SoundId;
  gain: number
}>;
export type SoundFailure = Readonly<{
  id: SoundId;
  detail: string
}>;

export const DEFAULT_SOUND: SoundPreferences = Object.freeze({ enabled: false, success: "success-classic", error: "error-classic", warning: "warning-classic", notification: "notification-soft" });

export function soundOptions(kind: SoundKind): SoundSelection[] {
  return [SOUND_NONE, ...Object.keys(sounds.sources[kind]) as SoundId[]];
}

export function isSoundSelection(kind: SoundKind, value: unknown): value is SoundSelection {
  return typeof value === "string" && (value === SOUND_NONE || Object.hasOwn(sounds.sources[kind], value));
}

export function isSoundId(value: unknown): value is SoundId {
  return value !== SOUND_NONE && SOUND_KINDS.some((kind) => isSoundSelection(kind, value));
}

export function soundLabel(value: SoundSelection): SoundLabel {
  if (value === SOUND_NONE) return "ui.notifications.sound.none";

  const kind = SOUND_KINDS.find((candidate) => Object.hasOwn(sounds.sources[candidate], value))!;
  const sources: Record<string, string> = sounds.sources[kind];
  return sources[value] as SoundLabel;
}

export function isSoundPreferences(value: unknown): value is SoundPreferences {
  return exactRecord(value, Object.keys(SOUND_FIELDS)) && typeof value.enabled === "boolean" && SOUND_KINDS.every((kind) => isSoundSelection(kind, value[kind]));
}

export function isSoundChange(value: unknown): value is SoundChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isSoundPreferences(value.value);
}

export function isSoundPlayback(value: unknown): value is SoundPlayback {
  return exactRecord(value, ["id", "gain"]) && isSoundId(value.id) && typeof value.gain === "number" && Number.isFinite(value.gain) && value.gain >= 0 && value.gain <= SOUND_FULL_GAIN;
}

export function isSoundFailure(value: unknown): value is SoundFailure {
  return exactRecord(value, ["id", "detail"]) && isSoundId(value.id) && typeof value.detail === "string" && value.detail.length <= SOUND_DIAGNOSTIC_LIMIT;
}

export function soundPlayback(value: SoundPreferences, kind: SoundKind, preview = false): SoundPlayback | null {
  const id = value[kind];
  if ((!preview && !value.enabled) || id === SOUND_NONE) return null;

  return { id, gain: SOUND_FULL_GAIN };
}

export const SOUND_PREFERENCES: SettingDefinition<SoundPreferences> = Object.freeze<SettingDefinition<SoundPreferences>>({
  key: SETTING_KEYS.soundPreferences,
  defaultValue: DEFAULT_SOUND,
  version: 1,
  location: SOUND_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isSoundPreferences,
  restore: (value) => isSoundPreferences(value) ? { ok: true, value } : { ok: false },
  migrate: () => ({ ok: false })
});

export const INITIAL_SOUND: SoundSnapshot = Object.freeze({ version: SOUND_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_SOUND });
