/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { STORAGE_DIGEST } from "../config/storage/contract";
import { createHash } from "node:crypto";
import { DatabaseSync } from "node:sqlite";
import migrations from "../config/storage/data/migrations.json";
import queries from "../config/storage/data/queries.json";
import { ApplicationFailure, diagnosticOf } from "../config/shared/messages/failure";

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

export function openDatabase(path: string): DatabaseSync {
  const database = new DatabaseSync(path);
  try {
    database.exec(queries.initialize);
    if (database.prepare(queries.foreignKeys).get()?.foreign_keys !== 1) throw new ApplicationFailure({ id: "error.storage.schema" });
    transaction(database, () => {
      database.exec(migrations.history);
      const history = database.prepare(queries.history).all();
      if (history.length > migrations.migrations.length) throw new ApplicationFailure({ id: "error.storage.schema" });
      for (const [index, migration] of migrations.migrations.entries()) {
        const hash = createHash(STORAGE_DIGEST.algorithm).update(JSON.stringify(migration)).digest(STORAGE_DIGEST.encoding);
        if (migration.version !== index + 1) throw new ApplicationFailure({ id: "error.storage.schema" });
        const applied = history[index];
        if (applied) {
          if (applied.version !== migration.version || applied.sha256 !== hash) throw new ApplicationFailure({ id: "error.storage.schema" });
          continue;
        }
        for (const statement of migration.statements) database.exec(statement);
        database.prepare(queries.recordMigration).run(migration.version, hash, new Date().toISOString());
      }
      if (database.prepare(queries.checkForeignKeys).all().length) throw new ApplicationFailure({ id: "error.storage.schema" });
    });
    return database;
  } catch (error) {
    database.close();
    if (error instanceof ApplicationFailure) throw error;
    throw new ApplicationFailure({ id: "error.storage.database" }, diagnosticOf(error));
  }
}
