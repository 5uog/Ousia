/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DatabaseSync } from "node:sqlite";
import { constants, copyFileSync } from "node:fs";
import { join } from "node:path";
import { STORAGE_PATHS, SETTING_KEYS } from "../../config/storage/paths";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { createSettings } from "../settings/values";
import { checkCapacity, flushPath, hashFile, layout } from "../files/filesystem";
import { inspectBackup, inspectDatabase } from "./integrity";
import { copyRecords, withCandidate } from "./staging";

export function restoreBackup(source: string, parent: string): string {
  const backup = inspectBackup(source);
  return withCandidate(parent, STORAGE_PATHS.restorePrefix, (candidate, destination) => {
    checkCapacity(candidate, backup.records.reduce((total, record) => total + BigInt(record.size_bytes), BigInt(backup.fingerprint.size)));

    const path = join(candidate, STORAGE_PATHS.database);
    copyFileSync(backup.path, path, constants.COPYFILE_EXCL);
    const fingerprint = hashFile(path);
    if (fingerprint.sha256 !== backup.fingerprint.sha256 || fingerprint.size !== backup.fingerprint.size) throw new ApplicationFailure({ id: "error.storage.backup" });

    copyRecords(backup.records, backup.files, layout(join(candidate, STORAGE_PATHS.files), true));

    const database = new DatabaseSync(path);
    try {
      createSettings(database).write(SETTING_KEYS.fileRoot, join(destination, STORAGE_PATHS.files));
      inspectDatabase(database);
    } finally {
      database.close();
    }
    flushPath(path);
  });
}
