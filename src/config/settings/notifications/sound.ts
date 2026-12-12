/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import sounds from "../../app/data/sounds.json";
import type { JobOutcome } from "../../jobs/schemas/contract";
import { DIAGNOSTIC_LIMIT } from "../../event-stream/logging";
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
const SOUND_SELECTION_FIELDS = {
  enabled: { target: "sound-enabled", label: "ui.notifications.sound.enabled", help: "ui.notifications.sound.enabled.help" },
  success: { target: "sound-success", label: "ui.notifications.sound.success", help: "ui.notifications.sound.selection.help" },
  error: { target: "sound-error", label: "ui.notifications.sound.error", help: "ui.notifications.sound.selection.help" },
  warning: { target: "sound-warning", label: "ui.notifications.sound.warning", help: "ui.notifications.sound.selection.help" },
  notification: { target: "sound-notification", label: "ui.notifications.sound.notification", help: "ui.notifications.sound.selection.help" }
} as const;
const SOUND_MASTER_FIELD = {
  volume: { target: "sound-volume", label: "ui.notifications.sound.volume", help: "ui.notifications.sound.volume.help" }
} as const;
const SOUND_CATEGORY_FIELDS = {
  successVolume: { target: "sound-success-volume", label: "ui.notifications.sound.successVolume", help: "ui.notifications.sound.categoryVolume.help" },
  errorVolume: { target: "sound-error-volume", label: "ui.notifications.sound.errorVolume", help: "ui.notifications.sound.categoryVolume.help" },
  warningVolume: { target: "sound-warning-volume", label: "ui.notifications.sound.warningVolume", help: "ui.notifications.sound.categoryVolume.help" },
  notificationVolume: { target: "sound-notification-volume", label: "ui.notifications.sound.notificationVolume", help: "ui.notifications.sound.categoryVolume.help" }
} as const;
export const SOUND_FIELDS = { ...SOUND_SELECTION_FIELDS, ...SOUND_MASTER_FIELD, ...SOUND_CATEGORY_FIELDS } as const;
export type SoundVolumeField = keyof typeof SOUND_MASTER_FIELD | keyof typeof SOUND_CATEGORY_FIELDS;
export const SOUND_VOLUME_FIELDS: readonly SoundVolumeField[] = Object.freeze(Object.keys({ ...SOUND_MASTER_FIELD, ...SOUND_CATEGORY_FIELDS }) as SoundVolumeField[]);
export const SOUND_VOLUME = { minimum: 0, maximum: 100, step: 1, default: 50 } as const;
export const SOUND_SWITCH_LOGS = { enabled: "log.notifications.sound.enabled", disabled: "log.notifications.sound.disabled" } as const;
export const SOUND_JOB_KIND = { completed: "success", failed: "error" } as const satisfies Record<JobOutcome, SoundKind>;
export const SOUND_FULL_GAIN = 1;
export const SOUND_PLAYBACK_MODE = { event: "queue", preview: "replace" } as const;
export type SoundPlaybackMode = (typeof SOUND_PLAYBACK_MODE)[keyof typeof SOUND_PLAYBACK_MODE];

type SoundSelectionPreferences = Readonly<{
  enabled: boolean
} & Record<SoundKind, SoundSelection>>;
type MasterSoundPreferences = SoundSelectionPreferences & Readonly<{
  volume: number
}>;
export type SoundPreferences = SoundSelectionPreferences & Readonly<Record<SoundVolumeField, number>>;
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

const DEFAULT_CATEGORY_VOLUMES = Object.freeze({ successVolume: SOUND_VOLUME.maximum, errorVolume: SOUND_VOLUME.maximum, warningVolume: SOUND_VOLUME.maximum, notificationVolume: SOUND_VOLUME.maximum });
export const DEFAULT_SOUND: SoundPreferences = Object.freeze({ enabled: false, success: "success-classic", error: "error-classic", warning: "warning-classic", notification: "notification-soft", volume: SOUND_VOLUME.default, ...DEFAULT_CATEGORY_VOLUMES });

export function soundVolumeField(kind: SoundKind): keyof typeof SOUND_CATEGORY_FIELDS {
  return `${kind}Volume`;
}

export function soundOptions(kind: SoundKind): SoundSelection[] {
  return [SOUND_NONE, ...Object.keys(sounds.sources[kind]) as SoundId[]];
}

export function isSoundSelection(kind: SoundKind, value: unknown): value is SoundSelection {
  return typeof value === "string" && (value === SOUND_NONE || Object.hasOwn(sounds.sources[kind], value));
}

export function isSoundId(value: unknown): value is SoundId {
  return value !== SOUND_NONE && SOUND_KINDS.some((kind) => isSoundSelection(kind, value));
}

export function soundKind(id: SoundId): SoundKind {
  return SOUND_KINDS.find((kind) => Object.hasOwn(sounds.sources[kind], id))!;
}

export function soundLabel(value: SoundSelection): SoundLabel {
  if (value === SOUND_NONE) return "ui.notifications.sound.none";

  const kind = soundKind(value);
  const sources: Record<string, string> = sounds.sources[kind];
  return sources[value] as SoundLabel;
}

function validSelections(value: Record<string, unknown>): boolean {
  return typeof value.enabled === "boolean" && SOUND_KINDS.every((kind) => isSoundSelection(kind, value[kind]));
}

function isSelectionPreferences(value: unknown): value is SoundSelectionPreferences {
  return exactRecord(value, Object.keys(SOUND_SELECTION_FIELDS)) && validSelections(value);
}

export function isSoundVolume(value: unknown): value is number {
  return isNonnegativeInteger(value) && value >= SOUND_VOLUME.minimum && value <= SOUND_VOLUME.maximum;
}

export function soundGain(value: SoundPreferences, kind: SoundKind): number {
  return (value.volume * value[soundVolumeField(kind)]) / (SOUND_VOLUME.maximum ** 2);
}

function isMasterPreferences(value: unknown): value is MasterSoundPreferences {
  return exactRecord(value, [...Object.keys(SOUND_SELECTION_FIELDS), ...Object.keys(SOUND_MASTER_FIELD)]) && validSelections(value) && isSoundVolume(value.volume);
}

export function isSoundPreferences(value: unknown): value is SoundPreferences {
  return exactRecord(value, Object.keys(SOUND_FIELDS)) && validSelections(value) && SOUND_VOLUME_FIELDS.every((field) => isSoundVolume(value[field]));
}

export function isSoundChange(value: unknown): value is SoundChange {
  return exactRecord(value, ["expectedRevision", "value"]) && isNonnegativeInteger(value.expectedRevision) && isSoundPreferences(value.value);
}

export function isSoundPlayback(value: unknown): value is SoundPlayback {
  return exactRecord(value, ["id", "gain"]) && isSoundId(value.id) && typeof value.gain === "number" && Number.isFinite(value.gain) && value.gain >= 0 && value.gain <= SOUND_FULL_GAIN;
}

export function isSoundFailure(value: unknown): value is SoundFailure {
  return exactRecord(value, ["id", "detail"]) && isSoundId(value.id) && typeof value.detail === "string" && value.detail.length <= DIAGNOSTIC_LIMIT;
}

export function soundPlayback(value: SoundPreferences, kind: SoundKind, preview = false): SoundPlayback | null {
  const id = value[kind];
  if ((!preview && !value.enabled) || id === SOUND_NONE) return null;

  return { id, gain: soundGain(value, kind) };
}

export const SOUND_PREFERENCES: SettingDefinition<SoundPreferences> = Object.freeze<SettingDefinition<SoundPreferences>>({
  key: SETTING_KEYS.soundPreferences,
  defaultValue: DEFAULT_SOUND,
  version: 3,
  location: SOUND_LOCATION,
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  validate: isSoundPreferences,
  restore: (value) => isSoundPreferences(value) ? { ok: true, value } : { ok: false },
  migrate: (version, value) => {
    if (version === 1 && isSelectionPreferences(value)) return {
      ok: true,
      value: { ...value, volume: SOUND_VOLUME.default, ...DEFAULT_CATEGORY_VOLUMES }
    };
    if (version === 2 && isMasterPreferences(value)) return {
      ok: true,
      value: { ...value, ...DEFAULT_CATEGORY_VOLUMES }
    };

    return { ok: false };
  }
});

export const INITIAL_SOUND: SoundSnapshot = Object.freeze({ version: SOUND_PREFERENCES.version, revision: INITIAL_SETTING_REVISION, value: DEFAULT_SOUND });
