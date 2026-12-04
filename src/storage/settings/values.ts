/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import { transaction } from "../database/transaction";
import queries from "../../config/storage/data/queries.json";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";

export function createSettings(database: DatabaseSync) {
  function writeValue(key: string, value: unknown) {
    const encoded = JSON.stringify(value);
    if (encoded === undefined) throw new ApplicationFailure({ id: "error.storage.settings" });

    database.prepare(queries.writeSetting).run(key, encoded, new Date().toISOString());
  }

  return {
    read(key: string): unknown {
      try {
        const row = database.prepare(queries.readSetting).get(key);
        return row && typeof row.value === "string" ? JSON.parse(row.value) as unknown : undefined;
      } catch (error) {
        throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
      }
    },
    write(key: string, value: unknown): void {
      try {
        writeValue(key, value);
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
    writeWithFiles(key: string, value: unknown, references: ReadonlyMap<string, string>): void {
      try {
        transaction(database, () => {
          writeValue(key, value);
          database.prepare(queries.deleteReferences).run(key);
          for (const [role, file] of references) database.prepare(queries.writeReference).run(key, role, file);
        });
      } catch (error) {
        if (error instanceof ApplicationFailure) throw error;
        throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
      }
    }
  };
}

export type Settings = ReturnType<typeof createSettings>;
