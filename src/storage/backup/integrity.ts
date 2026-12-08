/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DatabaseSync } from "node:sqlite";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { STORAGE_PATHS } from "../../config/storage/paths";
import { BACKUP_SCHEMA, SQLITE_INTEGRITY_OK, SQLITE_SIDECAR_SUFFIXES } from "../../config/storage/backup";
import { SHA256_PATTERN } from "../../config/storage/contract";
import { exactRecord, isNonnegativeInteger } from "../../config/shared/validation";
import queries from "../../config/storage/data/queries.json";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { createCatalog } from "../files/catalog";
import { directory, hashFile, layout, verify } from "../files/filesystem";

function invalid(): never {
  throw new ApplicationFailure({ id: "error.storage.backup" });
}

export function inspectDatabase(database: DatabaseSync) {
  const results = database.prepare(queries.integrityCheck).all();
  if (results.length !== 1 || Object.values(results[0]!)[0] !== SQLITE_INTEGRITY_OK || database.prepare(queries.checkForeignKeys).all().length || database.prepare(queries.pendingFiles).all().length || database.prepare(queries.unfinishedFiles).all().length || database.prepare(queries.pendingFileDeletions).all().length) invalid();
}

export function inspectBackup(source: string) {
  const root = directory(source, false);
  const manifest: unknown = JSON.parse(readFileSync(join(root, STORAGE_PATHS.backupManifest), "utf8"));
  if (!exactRecord(manifest, ["schema", "database"]) || manifest.schema !== BACKUP_SCHEMA || !exactRecord(manifest.database, ["size", "sha256"]) || !isNonnegativeInteger(manifest.database.size) || typeof manifest.database.sha256 !== "string" || !SHA256_PATTERN.test(manifest.database.sha256)) invalid();

  const path = join(root, STORAGE_PATHS.database);
  if (SQLITE_SIDECAR_SUFFIXES.some((suffix) => existsSync(`${path}${suffix}`))) invalid();

  const fingerprint = hashFile(path);
  if (fingerprint.size !== manifest.database.size || fingerprint.sha256 !== manifest.database.sha256) invalid();

  const files = layout(join(root, STORAGE_PATHS.files), false);
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    inspectDatabase(database);
    const records = createCatalog(database, () => files).list();

    for (const record of records) verify(join(files, record.relative_path), record);
    return { path, fingerprint, files, records };
  } finally {
    database.close();
  }
}
