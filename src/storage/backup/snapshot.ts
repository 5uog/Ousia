/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { STORAGE_PATHS } from "../../config/storage/paths";
import { BACKUP_SCHEMA } from "../../config/storage/backup";
import queries from "../../config/storage/data/queries.json";
import type { Catalog } from "../files/catalog";
import { checkCapacity, flushPath, hashFile, layout } from "../files/filesystem";
import { inspectBackup, inspectDatabase } from "./integrity";
import { copyRecords, withCandidate } from "./staging";

export function createBackup(database: DatabaseSync, catalog: Catalog, root: string, parent: string): string {
  catalog.recover();
  inspectDatabase(database);

  const records = catalog.list();
  return withCandidate(parent, STORAGE_PATHS.backupPrefix, (candidate) => {
    checkCapacity(candidate, records.reduce((total, record) => total + BigInt(record.size_bytes), 0n));

    const path = join(candidate, STORAGE_PATHS.database);
    database.prepare(queries.snapshotDatabase).run(path);
    flushPath(path);

    const files = layout(join(candidate, STORAGE_PATHS.files), true);
    copyRecords(records, root, files);

    const fingerprint = hashFile(path);
    writeFileSync(join(candidate, STORAGE_PATHS.backupManifest), JSON.stringify({ schema: BACKUP_SCHEMA, database: fingerprint }), { flag: "wx", flush: true });
    inspectBackup(candidate);
  });
}
