/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, mkdtempSync, renameSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { STORAGE_PATHS } from "../../config/storage/paths";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import { directory, flushDirectory, verifiedCopy } from "../files/filesystem";
import type { FileRecord } from "../../config/storage/contract";

export function copyRecords(records: readonly FileRecord[], source: string, destination: string) {
  for (const record of records) verifiedCopy(join(source, record.relative_path), join(destination, record.relative_path), record);
  flushDirectory(join(destination, STORAGE_PATHS.objects));
  flushDirectory(destination);
}

export function withCandidate(parent: string, prefix: string, operation: (candidate: string, destination: string) => void): string {
  const base = directory(parent, true);
  const candidate = mkdtempSync(join(base, `${STORAGE_PATHS.backupPendingPrefix}${prefix}`));
  const destination = join(base, basename(candidate).slice(STORAGE_PATHS.backupPendingPrefix.length));

  try {
    operation(candidate, destination);
    flushDirectory(candidate);

    renameSync(candidate, destination);
    flushDirectory(base);
    return destination;
  } catch (error) {
    if (existsSync(candidate)) rmSync(candidate, { recursive: true, force: true });
    throw new ApplicationFailure({ id: "error.storage.backup" }, diagnosticOf(error));
  }
}
