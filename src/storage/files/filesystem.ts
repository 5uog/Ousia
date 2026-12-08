/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { closeSync, constants, copyFileSync, existsSync, fsyncSync, lstatSync, mkdirSync, openSync, readSync, realpathSync, statfsSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { STORAGE_PATHS } from "../../config/storage/paths";
import { FILE_ID_PATTERN, STORAGE_DIGEST } from "../../config/storage/contract";
import type { FileRecord } from "../../config/storage/contract";
import { ApplicationFailure } from "../../config/shared/messages/failure";

export function invalidFile(detail?: string): never {
  throw new ApplicationFailure({ id: "error.storage.file" }, detail);
}

export function objectPath(id: string): string {
  if (!FILE_ID_PATTERN.test(id)) invalidFile(id);
  return `${STORAGE_PATHS.objects}/${id}`;
}

export function stagingPath(id: string): string {
  if (!FILE_ID_PATTERN.test(id)) invalidFile(id);
  return `${STORAGE_PATHS.staging}/${id}`;
}

export function directory(path: string, create: boolean): string {
  if (!isAbsolute(path)) invalidFile(path);
  if (create) mkdirSync(path, { recursive: true });
  if (!lstatSync(path).isDirectory()) invalidFile(path);
  return realpathSync(path);
}

export function layout(root: string, create: boolean): string {
  const resolved = directory(root, create);

  for (const child of [STORAGE_PATHS.objects, STORAGE_PATHS.staging]) {
    const path = join(resolved, child);
    directory(path, create);
  }

  return resolved;
}

export function hashBytes(data: Uint8Array): string {
  return createHash(STORAGE_DIGEST.algorithm).update(data).digest(STORAGE_DIGEST.encoding);
}

export function hashFile(path: string): {
  size: number;
  sha256: string
} {
  if (!lstatSync(path).isFile()) invalidFile(path);

  const hash = createHash(STORAGE_DIGEST.algorithm);
  const buffer = Buffer.allocUnsafe(STORAGE_PATHS.hashBufferBytes);
  const handle = openSync(path, "r");
  let size = 0;

  try {
    let count: number;
    while ((count = readSync(handle, buffer, 0, buffer.length, null)) > 0) {
      size += count;
      if (!Number.isSafeInteger(size)) invalidFile(path);
      hash.update(buffer.subarray(0, count));
    }
  } finally {
    closeSync(handle);
  }

  return { size, sha256: hash.digest(STORAGE_DIGEST.encoding) };
}

export function matches(path: string, record: FileRecord): boolean {
  if (!existsSync(path)) return false;

  const actual = hashFile(path);
  return actual.size === record.size_bytes && actual.sha256 === record.sha256;
}

export function verify(path: string, record: FileRecord): void {
  if (!matches(path, record)) invalidFile(record.id);
}

export function checkCapacity(path: string, bytes: bigint): void {
  const available = statfsSync(path, { bigint: true });
  if (available.bavail * available.bsize < bytes) throw new ApplicationFailure({ id: "error.storage.capacity" });
}

export function flushPath(path: string): void {
  const handle = openSync(path, "r+");

  try {
    fsyncSync(handle);
  } finally {
    closeSync(handle);
  }
}

export function flushDirectory(path: string): void {
  if (process.platform === "win32") return;

  const handle = openSync(path, "r");

  try {
    fsyncSync(handle);
  } finally {
    closeSync(handle);
  }
}

export function verifiedCopy(source: string, destination: string, record: FileRecord): void {
  verify(source, record);

  copyFileSync(source, destination, constants.COPYFILE_EXCL);
  flushPath(destination);

  verify(destination, record);
}
