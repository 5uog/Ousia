/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SQLOutputValue } from "node:sqlite";
import { SHA256_PATTERN } from "../../config/storage/contract";
import type { FileRecord, PendingFile } from "../../config/storage/contract";
import { invalidFile, objectPath, stagingPath } from "./filesystem";

type Row = Record<string, SQLOutputValue>;

export function recordOf(row: Row): FileRecord {
  const { id, kind, relative_path, size_bytes, sha256, origin, created_at, state } = row;
  if (typeof id !== "string" || typeof kind !== "string" || !kind || relative_path !== objectPath(id) || typeof size_bytes !== "number" || !Number.isSafeInteger(size_bytes) || size_bytes < 0 || typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256) || typeof origin !== "string" || !origin || typeof created_at !== "string" || (state !== "prepared" && state !== "moved" && state !== "committed")) invalidFile(String(id));
  return { id, kind, relative_path, size_bytes, sha256, origin, created_at, state };
}

export function pendingOf(row: Row): PendingFile {
  const file = recordOf(row);
  const stage = row.stage;
  const temporary_path = row.temporary_path;

  if ((stage !== "prepared" && stage !== "moved") || stage !== file.state || temporary_path !== stagingPath(file.id)) invalidFile(file.id);
  return { ...file, temporary_path, stage };
}

export function exactChange(changes: number | bigint, id: string): void {
  if (Number(changes) !== 1) invalidFile(id);
}
