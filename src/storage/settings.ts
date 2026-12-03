/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import queries from "../config/storage/data/queries.json";
import { ApplicationFailure, diagnosticOf } from "../config/shared/messages/failure";

export function createSettings(database: DatabaseSync) {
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
        const encoded = JSON.stringify(value);
        if (encoded === undefined) throw new ApplicationFailure({ id: "error.storage.settings" });
        database.prepare(queries.writeSetting).run(key, encoded, new Date().toISOString());
      } catch (error) {
        if (error instanceof ApplicationFailure) throw error;
        throw new ApplicationFailure({ id: "error.storage.settings" }, diagnosticOf(error));
      }
    }
  };
}
export type Settings = ReturnType<typeof createSettings>;
