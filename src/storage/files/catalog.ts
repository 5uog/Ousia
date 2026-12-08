/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { randomUUID } from "node:crypto";
import { existsSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import type { DatabaseSync } from "node:sqlite";
import { FILE_ID_PATTERN } from "../../config/storage/contract";
import type { FileInput, FileRecord, PendingFile } from "../../config/storage/contract";
import { STORAGE_PATHS } from "../../config/storage/paths";
import queries from "../../config/storage/data/queries.json";
import { transaction } from "../database/transaction";
import { checkCapacity, flushDirectory, hashBytes, hashFile, invalidFile, matches, objectPath, stagingPath, verify, verifiedCopy } from "./filesystem";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";

import { recordOf, pendingOf, exactChange } from "./records";

export function createCatalog(database: DatabaseSync, root: () => string) {
  const pending = () => database.prepare(queries.pendingFiles).all().map(pendingOf);
  const list = () => database.prepare(queries.committedFiles).all().map(recordOf);

  function advance(file: PendingFile): FileRecord {
    const base = root();
    const temporary = join(base, file.temporary_path);
    const destination = join(base, file.relative_path);

    if (!matches(destination, file)) {
      if (existsSync(destination) || !matches(temporary, file)) invalidFile(file.id);

      renameSync(temporary, destination);
      flushDirectory(join(base, STORAGE_PATHS.objects));
      flushDirectory(join(base, STORAGE_PATHS.staging));
    }

    verify(destination, file);
    if (file.stage === "prepared") {
      transaction(database, () => {
        exactChange(database.prepare(queries.moveFile).run(file.id).changes, file.id);
        exactChange(database.prepare(queries.movePending).run(new Date().toISOString(), file.id).changes, file.id);
      });
    }

    transaction(database, () => {
      exactChange(database.prepare(queries.commitFile).run(file.id).changes, file.id);
      exactChange(database.prepare(queries.deletePending).run(file.id).changes, file.id);
    });
    return { id: file.id, kind: file.kind, relative_path: file.relative_path, size_bytes: file.size_bytes, sha256: file.sha256, origin: file.origin, created_at: file.created_at, state: "committed" };
  }

  function abort(file: PendingFile): void {
    const base = root();
    for (const path of [file.temporary_path, file.relative_path]) rmSync(join(base, path), { force: true });
    flushDirectory(join(base, STORAGE_PATHS.objects));
    flushDirectory(join(base, STORAGE_PATHS.staging));

    transaction(database, () => {
      exactChange(database.prepare(queries.deletePending).run(file.id).changes, file.id);
      exactChange(database.prepare(queries.abortFile).run(file.id).changes, file.id);
    });
  }

  function recoverDeletions(): void {
    for (const row of database.prepare(queries.pendingFileDeletions).all()) {
      const id = row.file_id;
      if (typeof id !== "string" || !FILE_ID_PATTERN.test(id) || database.prepare(queries.catalogFile).get(id)) invalidFile();

      try {
        rmSync(join(root(), objectPath(id)), { force: true });
        rmSync(join(root(), stagingPath(id)), { force: true });
        flushDirectory(join(root(), STORAGE_PATHS.objects));
        flushDirectory(join(root(), STORAGE_PATHS.staging));

        exactChange(database.prepare(queries.deleteFileDeletion).run(id).changes, id);
      } catch (error) {
        if (error instanceof ApplicationFailure) throw error;
        throw new ApplicationFailure({ id: "error.storage.file" }, diagnosticOf(error));
      }
    }
  }

  // Called inside the owner's transaction, after dependent references have been removed.
  function scheduleDeletion(file: FileRecord): void {
    database.prepare(queries.insertFileDeletion).run(file.id);
    if (file.state !== "committed") exactChange(database.prepare(queries.deletePending).run(file.id).changes, file.id);
    exactChange(database.prepare(queries.deleteCatalogFile).run(file.id).changes, file.id);
  }

  function recover(): void {
    recoverDeletions();
    if (database.prepare(queries.unfinishedFiles).all().length) invalidFile();

    for (const file of pending()) {
      const base = root();
      const destination = join(base, file.relative_path);
      const temporary = join(base, file.temporary_path);
      if (matches(destination, file) || (!existsSync(destination) && matches(temporary, file))) advance(file);
      else abort(file);
    }
    // Only generated staging names can be collected; committed files are never removed here.
    const staging = join(root(), STORAGE_PATHS.staging);
    for (const entry of readdirSync(staging, { withFileTypes: true })) {
      if (entry.isFile() && FILE_ID_PATTERN.test(entry.name)) rmSync(join(staging, entry.name));
    }

    for (const file of list()) verify(join(root(), file.relative_path), file);
  }

  function commit(input: FileInput): FileRecord {
    if (!input.kind || !input.origin) invalidFile();

    const base = root();
    const id = randomUUID();
    const relative_path = objectPath(id);
    const temporary_path = stagingPath(id);
    const temporary = join(base, temporary_path);

    if ("sourcePath" in input && !isAbsolute(input.sourcePath)) invalidFile(input.sourcePath);

    const fingerprint = "data" in input ? { size: input.data.byteLength, sha256: hashBytes(input.data) } : hashFile(input.sourcePath);
    const { size: size_bytes, sha256 } = fingerprint;

    const existing = database.prepare(queries.findCommittedFile).get(input.kind, input.origin, size_bytes, sha256);
    if (existing) {
      const file = recordOf(existing);
      verify(join(base, file.relative_path), file);
      return file;
    }

    const created_at = new Date().toISOString();
    const file: PendingFile = { id, kind: input.kind, relative_path, size_bytes, sha256, origin: input.origin, created_at, state: "prepared", temporary_path, stage: "prepared" };

    try {
      checkCapacity(base, BigInt(size_bytes));
      if ("data" in input) writeFileSync(temporary, input.data, { flag: "wx", flush: true });
      else verifiedCopy(input.sourcePath, temporary, file);

      verify(temporary, file);
      flushDirectory(join(base, STORAGE_PATHS.staging));
      transaction(database, () => {
        database.prepare(queries.insertFile).run(id, input.kind, relative_path, size_bytes, sha256, input.origin, created_at);
        database.prepare(queries.insertPending).run(id, temporary_path, created_at);
      });

      return advance(file);
    } catch (error) {
      // The database commit outcome may be uncertain after an I/O error. Recovery owns staging cleanup.
      if (error instanceof ApplicationFailure) throw error;
      throw new ApplicationFailure({ id: "error.storage.file" }, diagnosticOf(error));
    }
  }

  function get(id: string): FileRecord {
    const row = database.prepare(queries.committedFile).get(id);
    if (!row) invalidFile(id);
    return recordOf(row);
  }

  function locate(id: string): string {
    const file = get(id);
    const path = join(root(), file.relative_path);

    verify(path, file);
    return path;
  }

  function read(id: string): Buffer {
    const file = get(id);
    const bytes = readFileSync(locate(id));

    if (bytes.length !== file.size_bytes || hashBytes(bytes) !== file.sha256) invalidFile(id);
    return bytes;
  }

  function readArrayBuffer(id: string): ArrayBuffer {
    const bytes = read(id);
    const buffer = bytes.buffer;
    if (buffer instanceof ArrayBuffer && bytes.byteOffset === 0 && bytes.byteLength === buffer.byteLength) return buffer;

    return Uint8Array.from(bytes).buffer;
  }

  return { recover, recoverDeletions, scheduleDeletion, commit, get, locate, read, readArrayBuffer, list, pending };
}

export type Catalog = ReturnType<typeof createCatalog>;
