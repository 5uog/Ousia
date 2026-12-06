/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SettingApplication, SettingDefinition, StoredSetting } from "../../../config/settings/definition";
import type { Storage } from "../../../storage/entry";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

export type SettingUpdate<T> = Readonly<{
  record: StoredSetting<T>;
  application: SettingApplication<T>
}>;

export function createSettingApplication<T>(settings: Storage["settings"], definition: SettingDefinition<T>, readEffective: () => T | null, apply: (value: T) => T | Promise<T>) {
  let active = false;

  function effective(): T | null {
    try {
      return readEffective();
    } catch {
      return null;
    }
  }

  return {
    read: () => settings.readVersioned(definition),
    async update(expectedRevision: number, value: T): Promise<SettingUpdate<T>> {
      if (active) throw new ApplicationFailure({ id: "error.settings.conflict" });

      active = true;

      try {
        const record = settings.writeVersioned(definition, expectedRevision, value);
        const timing = definition.timing;
        if (timing !== "immediate") return {
          record,
          application: { stored: record.value, timing, status: "pending", effective: effective() }
        };

        try {
          const applied = await apply(record.value);
          if (!definition.validate(applied)) throw new ApplicationFailure({ id: "error.invalid.request" });

          return {
            record,
            application: { stored: record.value, timing, status: "applied", effective: applied }
          };
        } catch (error) {
          return {
            record,
            application: { stored: record.value, timing, status: "failed", effective: effective(), error: error instanceof ApplicationFailure ? error.error : { id: "error.request.failed" } }
          };
        }
      } finally {
        active = false;
      }
    }
  };
}
