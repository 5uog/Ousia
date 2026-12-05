/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, defaultDesktopSettings, isDesktopSettingChange } from "../../config/settings/desktop";
import type { DesktopSettingId, DesktopSettingChange, DesktopSettingState, DesktopSettingsSnapshot, DesktopValue, DesktopValues } from "../../config/settings/desktop";
import type { SettingDefinition, StoredSetting } from "../../config/settings/definition";
import type { Settings } from "../../storage/settings/values";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import type { ErrorId } from "../../config/shared/messages/types";

export function createDesktopSettings(settings: Settings) {
  const states = { ...defaultDesktopSettings() };
  const effects = new Map<DesktopSettingId, (value: DesktopValue) => DesktopValue | null>();
  let guard: (change: DesktopSettingChange) => void = () => undefined;

  function read<K extends DesktopSettingId>(key: K): StoredSetting<DesktopValues[K]> {
    const definition: SettingDefinition<DesktopValues[K]> = DESKTOP_SETTINGS[key];
    return settings.readVersioned(definition);
  }

  for (const key of DESKTOP_SETTING_IDS) {
    const record = read(key);
    states[key] = { record, application: { stored: record.value, timing: DESKTOP_SETTINGS[key].timing, status: "pending", effective: null } };
  }

  function recordEffective(key: DesktopSettingId, effective: DesktopValue | null, error?: ErrorId) {
    const { record } = states[key];
    const timing = DESKTOP_SETTINGS[key].timing;
    const base = { stored: record.value, timing };
    states[key] = { record, application: error || effective === null ? { ...base, status: "failed", effective, error: { id: error ?? "error.desktop.apply" } } : { ...base, status: "applied", effective } };
  }

  function apply(key: DesktopSettingId, value: DesktopValue) {
    const previous = states[key].application.effective;
    try {
      const effect = effects.get(key);
      if (!effect) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

      const effective = effect(value);
      recordEffective(key, effective, effective === value ? undefined : "error.desktop.apply");
    } catch (error) {
      recordEffective(key, previous, error instanceof ApplicationFailure ? error.error.id : "error.desktop.apply");
    }
  }

  return {
    snapshot: (): DesktopSettingsSnapshot => ({ ...states }),
    get<K extends DesktopSettingId>(key: K): DesktopValues[K] {
      // Every record entered the projection through its own validated definition.
      return states[key].record.value as DesktopValues[K];
    },
    setGuard(next: typeof guard) {
      guard = next;
    },
    connect<K extends DesktopSettingId>(key: K, effect: (value: DesktopValues[K]) => DesktopValues[K] | null) {
      const definition: SettingDefinition<DesktopValues[K]> = DESKTOP_SETTINGS[key];
      effects.set(key, (value) => {
        if (!definition.validate(value)) throw new ApplicationFailure({ id: "error.invalid.request" });
        return effect(value);
      });
    },
    applyStored(key: DesktopSettingId) {
      apply(key, states[key].record.value);
    },
    recordEffective,
    update(change: DesktopSettingChange): DesktopSettingState {
      if (!isDesktopSettingChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      const { key, expectedRevision, value } = change;
      guard(change);
      const previous = states[key];
      const definition: SettingDefinition<DesktopValue> = DESKTOP_SETTINGS[key];
      const record = settings.writeVersioned(definition, expectedRevision, value);
      states[key] = { record, application: { stored: record.value, timing: definition.timing, status: "pending", effective: previous.application.effective } };
      if (definition.timing === "immediate") apply(key, record.value);
      return states[key];
    }
  };
}

export type DesktopSettings = ReturnType<typeof createDesktopSettings>;
