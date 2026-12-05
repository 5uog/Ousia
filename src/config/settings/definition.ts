/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SettingsCategory, SettingsSectionId } from "../ui/settings-categories";
import type { ErrorId, Message, MessageId } from "../shared/messages/types";
import { exactRecord, isNonnegativeInteger } from "../shared/validation";

export const INITIAL_SETTING_REVISION = 0;

export type SettingLocation = { [C in SettingsCategory]: Readonly<{
  category: C;
  section: SettingsSectionId<C>
}> }[SettingsCategory];
export type ApplicationTiming = "immediate" | "next-startup" | "next-calculation";

export const TIMING_LABELS = { immediate: "ui.settings.timing.immediate", "next-startup": "ui.settings.timing.startup", "next-calculation": "ui.settings.timing.calculation" } as const satisfies Record<ApplicationTiming, MessageId>;

export type RestoredValue<T> = Readonly<{
  ok: true;
  value: T
}> | Readonly<{
  ok: false
}>;

export type SettingCodec<T> = Readonly<{
  key: string;
  defaultValue: T;
  validate: (value: unknown) => value is T;
  restore: (value: unknown) => RestoredValue<T>
}>;

export type SettingDefinition<T> = SettingCodec<T> & Readonly<{
  location: SettingLocation;
  version: number;
  timing: ApplicationTiming;
  earlyStartup: boolean;
  importable: boolean;
  resettable: boolean;
  migrate: (version: number, value: unknown) => RestoredValue<T>
}>;

export type StoredSetting<T> = Readonly<{
  version: number;
  revision: number;
  value: T
}>;
export type SettingApplication<T> = Readonly<{
  stored: T;
  timing: ApplicationTiming
}> & (Readonly<{
  status: "applied";
  effective: T
}> | Readonly<{
  status: "pending";
  effective: T | null
}> | Readonly<{
  status: "failed";
  effective: T | null;
  error: Message<ErrorId>
}>);

export function restoreSetting<T>(definition: SettingDefinition<T>, raw: unknown): StoredSetting<T> | null {
  if (raw === undefined) return { version: definition.version, revision: INITIAL_SETTING_REVISION, value: definition.defaultValue };

  if (exactRecord(raw, ["version", "revision", "value"])) {
    if (!isNonnegativeInteger(raw.version) || !isNonnegativeInteger(raw.revision) || raw.version > definition.version) return null;

    const restored = raw.version === definition.version ? (definition.validate(raw.value) ? { ok: true as const, value: raw.value } : { ok: false as const }) : definition.migrate(raw.version, raw.value);
    return restored.ok && definition.validate(restored.value) ? { version: definition.version, revision: raw.revision, value: restored.value } : null;
  }

  const restored = definition.restore(raw);
  return restored.ok && definition.validate(restored.value) ? { version: definition.version, revision: INITIAL_SETTING_REVISION, value: restored.value } : null;
}
