/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, defaultDesktopSettings, isDesktopSettingChange } from "../../../config/settings/desktop/desktop";
import type { DesktopSettingId, DesktopSettingChange, DesktopSettingState, DesktopSettingsSnapshot, DesktopValue, DesktopValues } from "../../../config/settings/desktop/desktop";
import type { SettingDefinition, StoredSetting } from "../../../config/settings/definition";
import type { Storage } from "../../../storage/entry";
import { ApplicationFailure, failureDetailOf } from "../../../config/shared/messages/failure";
import { desktopLogSubject, desktopLogValue } from "../../../config/settings/desktop/desktop-label";
import { isWindowSize } from "../../../config/settings/desktop/window-geometry";
import type { ErrorId, LogId, Message } from "../../../config/shared/messages/types";

function sameDesktopValue(left: DesktopValue | null, right: DesktopValue | null) {
  return isWindowSize(left) && isWindowSize(right) ? left.width === right.width && left.height === right.height : left === right;
}

function sameApplication(left: DesktopSettingState["application"], right: DesktopSettingState["application"]): boolean {
  if (left.status !== right.status || left.timing !== right.timing) return false;
  if (!sameDesktopValue(left.stored, right.stored) || !sameDesktopValue(left.effective, right.effective)) return false;

  return left.status !== "failed" || (right.status === "failed" && left.error.id === right.error.id);
}

export function createDesktopSettings(settings: Storage["settings"]) {
  const states = { ...defaultDesktopSettings() };
  const effects = new Map<DesktopSettingId, {
    apply: (value: DesktopValue) => DesktopValue | null | undefined | Promise<DesktopValue | null | undefined>;
    read: () => DesktopValue | null
  }>();
  const applications = new Map<DesktopSettingId, symbol>();
  let updating = false;
  let guard: (change: DesktopSettingChange) => void = () => undefined;
  let reportFailure: (key: DesktopSettingId, error: ErrorId, detail?: string) => void = () => undefined;
  let reportOperation: (message: Message<LogId>) => void = () => undefined;
  const reported = new Map<DesktopSettingId, {
    revision: number;
    application: DesktopSettingState["application"];
    detail: string | undefined
  }>();

  function reportOutcome(key: DesktopSettingId, detail?: string) {
    const { record, application } = states[key];
    const previous = reported.get(key);
    if (previous?.revision === record.revision && sameApplication(previous.application, application) && previous.detail === detail) return;

    reported.set(key, { revision: record.revision, application, detail });

    if (application.status === "pending") return;

    if (application.status === "failed") {
      reportFailure(key, application.error.id, detail);
      return;
    }

    const setting = desktopLogSubject(key);
    const value = desktopLogValue(record.value, key);

    if (sameDesktopValue(record.value, application.effective)) reportOperation({
      id: "log.desktop.applied",
      params: { setting, value }
    });
    else reportOperation({
      id: "log.desktop.adjusted",
      params: { setting, stored: value, effective: desktopLogValue(application.effective, key) }
    });
  }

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

  function recordEffective(key: DesktopSettingId, effective: DesktopValue | null, error?: ErrorId, appliedRevision?: number, detail?: string) {
    const { record } = states[key];
    const timing = DESKTOP_SETTINGS[key].timing;
    const base = { stored: record.value, timing };

    if (appliedRevision !== undefined && record.revision !== appliedRevision) {
      if (timing === "immediate") return;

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
    reportOutcome(key, detail);
  }

  async function apply(key: DesktopSettingId, value: DesktopValue) {
    const { record, application } = states[key];
    const revision = record.revision;
    const attempt = Symbol();
    applications.set(key, attempt);
    states[key] = {
      record,
      application: { stored: value, timing: DESKTOP_SETTINGS[key].timing, status: "pending", effective: application.effective }
    };

    try {
      const effect = effects.get(key);
      if (!effect) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

      const effective = await effect.apply(value);
      if (applications.get(key) !== attempt) return;

      if (typeof effective === "undefined") {
        if (states[key].record.revision === revision) {
          states[key] = {
            record,
            application: { stored: record.value, timing: DESKTOP_SETTINGS[key].timing, status: "pending", effective: application.effective }
          };
          reportOutcome(key);
        }

        return;
      }

      const matches = effective !== null && sameDesktopValue(effective, value);
      recordEffective(key, effective, matches ? undefined : key === "login" ? "error.desktop.login" : "error.desktop.apply", revision);
    } catch (error) {
      if (applications.get(key) !== attempt) return;

      let effective: DesktopValue | null;
      try {
        effective = effects.get(key)?.read() ?? null;
      } catch {
        effective = null;
      }

      const reason = error instanceof ApplicationFailure ? error.error.id : key === "login" ? "error.desktop.login" : "error.desktop.apply";
      recordEffective(key, effective, reason, revision, failureDetailOf(error));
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
    setOperationReporter(reporter: typeof reportOperation) {
      reportOperation = reporter;
    },
    setGuard(next: typeof guard) {
      guard = next;
    },
    connect<K extends DesktopSettingId>(key: K, effect: (value: DesktopValues[K]) => DesktopValues[K] | null | undefined | Promise<DesktopValues[K] | null | undefined>, readEffective: () => DesktopValues[K] | null = () => null) {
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
      return apply(key, states[key].record.value);
    },
    recordEffective,
    async update(change: DesktopSettingChange): Promise<DesktopSettingState> {
      if (!isDesktopSettingChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (updating) throw new ApplicationFailure({ id: "error.settings.conflict" });

      updating = true;

      try {
        const { key, expectedRevision, value } = change;
        guard(change);
        const previous = states[key];
        const definition: SettingDefinition<DesktopValue> = DESKTOP_SETTINGS[key];

        const record = settings.writeVersioned(definition, expectedRevision, value);
        states[key] = {
          record,
          application: { stored: record.value, timing: definition.timing, status: "pending", effective: previous.application.effective }
        };

        reportOperation({
          id: "log.desktop.saved",
          params: { setting: desktopLogSubject(key), value: desktopLogValue(record.value, key) }
        });

        if (definition.timing === "immediate") await apply(key, record.value);

        return states[key];
      } finally {
        updating = false;
      }
    }
  };
}

export type DesktopSettings = ReturnType<typeof createDesktopSettings>;
