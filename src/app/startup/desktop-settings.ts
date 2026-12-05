/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, defaultDesktopSettings, isDesktopSettingChange } from "../../config/settings/desktop";
import type { DesktopSettingId, DesktopSettingChange, DesktopSettingState, DesktopSettingsSnapshot, DesktopValue, DesktopValues } from "../../config/settings/desktop";
import type { SettingDefinition, StoredSetting } from "../../config/settings/definition";
import type { Storage } from "../../storage/entry";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import type { ErrorId } from "../../config/shared/messages/types";

export function createDesktopSettings(settings: Storage["settings"]) {
  const states = { ...defaultDesktopSettings() };
  const effects = new Map<DesktopSettingId, {
    apply: (value: DesktopValue) => DesktopValue | null;
    read: () => DesktopValue | null
  }>();
  let guard: (change: DesktopSettingChange) => void = () => undefined;
  let reportFailure: (key: DesktopSettingId, error: ErrorId) => void = () => undefined;

  function read<K extends DesktopSettingId>(key: K): StoredSetting<DesktopValues[K]> {
    const definition: SettingDefinition<DesktopValues[K]> = DESKTOP_SETTINGS[key];
    return settings.readVersioned(definition);
  }

  for (const key of DESKTOP_SETTING_IDS) {
    const record = read(key);
    states[key] = {
      record,
      application: { stored: record.value, timing: DESKTOP_SETTINGS[key].timing, status: "pending", effective: null }
    };
  }

  function recordEffective(key: DesktopSettingId, effective: DesktopValue | null, error?: ErrorId, appliedRevision?: number) {
    const { record } = states[key];
    const timing = DESKTOP_SETTINGS[key].timing;
    const base = { stored: record.value, timing };
    if (appliedRevision !== undefined && record.revision !== appliedRevision) {
      states[key] = {
        record,
        application: { ...base, status: "pending", effective }
      };
      return;
    }
    states[key] = { record, application: error || effective === null ? {
      ...base,
      status: "failed",
      effective,
      error: { id: error ?? "error.desktop.apply" }
    } : { ...base, status: "applied", effective } };
    const application = states[key].application;
    if (application.status === "failed") reportFailure(key, application.error.id);
  }

  function apply(key: DesktopSettingId, value: DesktopValue) {
    try {
      const effect = effects.get(key);
      if (!effect) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

      const effective = effect.apply(value);
      recordEffective(key, effective, effective === value ? undefined : "error.desktop.apply");
    } catch (error) {
      let effective: DesktopValue | null;
      try {
        effective = effects.get(key)?.read() ?? null;
      } catch {
        effective = null;
      }
      recordEffective(key, effective, error instanceof ApplicationFailure ? error.error.id : "error.desktop.apply");
    }
  }

  return {
    snapshot: (): DesktopSettingsSnapshot => ({ ...states }),
    get<K extends DesktopSettingId>(key: K): DesktopValues[K] {
      const value = states[key].record.value;
      const definition: SettingDefinition<DesktopValues[K]> = DESKTOP_SETTINGS[key];
      if (!definition.validate(value)) throw new ApplicationFailure({ id: "error.storage.settings" });
      return value;
    },
    setFailureReporter(reporter: typeof reportFailure) {
      reportFailure = reporter;
    },
    setGuard(next: typeof guard) {
      guard = next;
    },
    connect<K extends DesktopSettingId>(key: K, effect: (value: DesktopValues[K]) => DesktopValues[K] | null, readEffective: () => DesktopValues[K] | null = () => null) {
      const definition: SettingDefinition<DesktopValues[K]> = DESKTOP_SETTINGS[key];
      effects.set(key, {
        apply: (value) => {
          if (!definition.validate(value)) throw new ApplicationFailure({ id: "error.invalid.request" });
          return effect(value);
        },
        read: readEffective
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
      states[key] = {
        record,
        application: { stored: record.value, timing: definition.timing, status: "pending", effective: previous.application.effective }
      };
      if (definition.timing === "immediate") apply(key, record.value);
      return states[key];
    }
  };
}

export type DesktopSettings = ReturnType<typeof createDesktopSettings>;
