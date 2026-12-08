/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import { transaction } from "../database/transaction";
import queries from "../../config/storage/data/queries.json";
import { restoreSetting } from "../../config/settings/definition";
import type { SettingCodec, SettingDefinition, StoredSetting } from "../../config/settings/definition";
import { isNonnegativeInteger } from "../../config/shared/validation";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";

export function createSettings(database: DatabaseSync) {
  function writeValue(key: string, value: unknown) {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new ApplicationFailure({ id: "error.storage.settings" });

    database.prepare(queries.writeSetting).run(key, encoded, new Date().toISOString());
  }

  function read(key: string): unknown {
    try {
      const row = database.prepare(queries.readSetting).get(key);
      return row && typeof row.value === "string" ? JSON.parse(row.value) as unknown : undefined;
    } catch (error) {
      throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
    }
  }

  function write(key: string, value: unknown): void {
    try {
      writeValue(key, value);
    } catch (error) {
      if (error instanceof ApplicationFailure) throw error;
      throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
    }
  }

  function readVersioned<T>(definition: SettingDefinition<T>): StoredSetting<T> {
    const restored = restoreSetting(definition, read(definition.key));
    if (!restored || !definition.validate(restored.value)) throw new ApplicationFailure({ id: "error.storage.settings" });
    return restored;
  }

  return {
    read,
    write,
    readTyped<T>(definition: SettingCodec<T>, fallback: T = definition.defaultValue): T {
      const raw = read(definition.key);
      const restored = raw === undefined ? { ok: true as const, value: fallback } : definition.restore(raw);

      if (!restored.ok || !definition.validate(restored.value)) throw new ApplicationFailure({ id: "error.storage.settings" });
      return restored.value;
    },
    writeTyped<T>(definition: SettingCodec<T>, value: T): void {
      if (!definition.validate(value)) throw new ApplicationFailure({ id: "error.invalid.request" });

      write(definition.key, value);
    },
    readVersioned,
    writeVersioned<T>(definition: SettingDefinition<T>, expectedRevision: number, value: T): StoredSetting<T> {
      if (!isNonnegativeInteger(expectedRevision) || !definition.validate(value)) throw new ApplicationFailure({ id: "error.invalid.request" });

      try {
        return transaction(database, () => {
          const current = readVersioned(definition);
          if (current.revision !== expectedRevision || current.revision === Number.MAX_SAFE_INTEGER) throw new ApplicationFailure({ id: "error.settings.conflict" });

          const next = { version: definition.version, revision: current.revision + 1, value };
          writeValue(definition.key, next);
          return next;
        });
      } catch (error) {
        if (error instanceof ApplicationFailure) throw error;
        throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
      }
    },
    references(key: string): Map<string, string> {
      const references = new Map<string, string>();
      for (const row of database.prepare(queries.readReferences).all(key)) {
        if (typeof row.role !== "string" || typeof row.file_id !== "string") throw new ApplicationFailure({ id: "error.storage.settings" });
        references.set(row.role, row.file_id);
      }

      return references;
    },
    writeWithFiles(key: string, value: unknown, references: ReadonlyMap<string, string>, afterWrite?: () => void): void {
      try {
        transaction(database, () => {
          writeValue(key, value);
          database.prepare(queries.deleteReferences).run(key);

          for (const [role, file] of references) database.prepare(queries.writeReference).run(key, role, file);
          afterWrite?.();
        });
      } catch (error) {
        if (error instanceof ApplicationFailure) throw error;
        throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
      }
    }
  };
}

export type Settings = ReturnType<typeof createSettings>;
