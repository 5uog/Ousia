/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import queries from "../../config/storage/data/queries.json";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";

export function transaction<T>(database: DatabaseSync, execute: () => T): T {
  database.exec(queries.begin);

  try {
    const value = execute();
    database.exec(queries.commit);
    return value;
  } catch (error) {
    try {
      database.exec(queries.rollback);
    } catch (rollback) {
      throw new ApplicationFailure({ id: "error.storage.database" }, `${diagnosticOf(error)}\n${diagnosticOf(rollback)}`);
    }
    throw error;
  }
}
