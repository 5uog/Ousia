/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { BUILD_DIRECTORY_REMOVAL } from "../../build/config/paths.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { BROKER } from "../config/native-broker.mjs";
import { ARCHIVE } from "../config/archive.mjs";
import { NATIVE_DRAG } from "../config/native-drag.mjs";
import { STORAGE } from "../config/storage.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {unknown} pid */
function processAlive(pid) {
  if (typeof pid !== "number" || !Number.isSafeInteger(pid) || pid <= 0) return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code !== "ESRCH";
  }
}

/** @param {string} path */
function readRecord(path) {
  if (!existsSync(path)) return null;
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
  return JSON.parse(readFileSync(path, "utf8"));
}

/** @param {string} root */
function assertNoOwnedProcesses(root) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !entry.name.startsWith(CAPTURE.sessionPrefix)) continue;
    const session = join(root, entry.name);
    const results = join(session, CAPTURE.results), execution = join(session, CAPTURE.execution);
    const exited = readRecord(join(results, CAPTURE.processExit));
    const environment = readRecord(join(results, CAPTURE.environmentFile));
    const startup = readRecord(join(results, CAPTURE.startupDiagnostics));
    const stopped = readRecord(join(execution, BROKER.directory, BROKER.stopped));
    const broker = readRecord(join(execution, BROKER.directory, BROKER.ready));
    if ((!exited && processAlive(environment?.browserPid ?? startup?.browserPid)) || (!stopped && processAlive(broker?.pid))) throw new Error(messages.errorText("tooling.render_measure.workspace_busy", session));
  }
}

/** @param {string} root @param {string} claim */
function assertExclusiveClaim(root, claim) {
  // Publish a unique claim before inspecting competitors. A contender arriving
  // after this inspection must see our claim and cannot enter the workspace.
  for (const entry of readdirSync(root)) {
    const match = STORAGE.workspaceClaimPattern.exec(entry);
    if (!match || entry === claim) continue;

    const path = join(root, entry);
    if (processAlive(Number(match[1]))) throw new Error(messages.errorText("tooling.render_measure.workspace_busy", path));
    rmSync(path, { force: true });
  }
}

/** @template T @param {string} path @param {(root: string) => T | Promise<T>} operation */
export async function withWorkspaceLock(path, operation) {
  mkdirSync(path, { recursive: true });
  if (lstatSync(path).isSymbolicLink()) throw new Error(messages.errorText("tooling.render_measure.invalid", path));

  const root = realpathSync(path), lock = join(root, STORAGE.workspaceLock);
  const claim = `${STORAGE.workspaceClaimPrefix}${process.pid}-${randomUUID()}`;
  const claimPath = join(root, claim);
  closeSync(openSync(claimPath, "wx"));
  try {
    assertExclusiveClaim(root, claim);
    const owner = readRecord(lock);
    if (owner && (!Number.isSafeInteger(owner.pid) || owner.pid <= 0 || processAlive(owner.pid))) throw new Error(messages.errorText("tooling.render_measure.workspace_busy", lock));
    assertNoOwnedProcesses(root);

    if (owner) rmSync(lock);
    const fd = openSync(lock, "wx");
    try {
      writeFileSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
      return await operation(root);
    } finally {
      closeSync(fd);
      rmSync(lock, { force: true });
    }
  } finally {
    rmSync(claimPath, { force: true });
  }
}

/** @param {string} root */
export function retirePreviousMeasurements(root) {
  assertNoOwnedProcesses(root);
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    const name = entry.name;
    const suffix = [ARCHIVE.temporarySuffix, ARCHIVE.suffix, ARCHIVE.legacySuffix].find((value) => name.endsWith(value));
    const ownedSession = entry.isDirectory() && CAPTURE.sessionNamePattern.test(name);
    const ownedArchive = entry.isFile() && suffix && CAPTURE.sessionNamePattern.test(name.slice(0, -suffix.length));
    if (ownedSession || ownedArchive || (entry.isDirectory() && name === NATIVE_DRAG.buildDirectory)) rmSync(join(root, name), BUILD_DIRECTORY_REMOVAL);
  }
}

/** @param {string} path */
export async function cleanWorkspace(path) {
  if (!existsSync(path)) return;
  await withWorkspaceLock(path, (root) => {
    for (const entry of readdirSync(root)) {
      if (entry !== STORAGE.workspaceLock && !STORAGE.workspaceClaimPattern.test(entry)) rmSync(join(root, entry), BUILD_DIRECTORY_REMOVAL);
    }
  });
  // A concurrently started session may have acquired the lock after cleanup. Never remove its contents.
  try {
    rmdirSync(path);
  } catch (error) {
    if (error?.code !== "ENOTEMPTY" && error?.code !== "ENOENT") throw error;
  }
}
