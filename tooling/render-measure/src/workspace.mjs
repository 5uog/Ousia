/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, readdirSync, realpathSync, rmSync, rmdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { BUILD_DIRECTORY_REMOVAL } from "../../build/config/paths.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { BROKER } from "../config/native-broker.mjs";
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
    const stopped = readRecord(join(execution, BROKER.directory, BROKER.stopped));
    const broker = readRecord(join(execution, BROKER.directory, BROKER.ready));
    if ((!exited && processAlive(environment?.browserPid)) || (!stopped && processAlive(broker?.pid))) throw new Error(messages.errorText("tooling.render_measure.workspace_busy", session));
  }
}

/** @template T @param {string} path @param {(root: string) => T | Promise<T>} operation @param {boolean} [recoverStale] */
export async function withWorkspaceLock(path, operation, recoverStale = false) {
  mkdirSync(path, { recursive: true });
  if (lstatSync(path).isSymbolicLink()) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
  const root = realpathSync(path), lock = join(root, STORAGE.workspaceLock);
  let fd;
  try {
    fd = openSync(lock, "wx");
  } catch (error) {
    if (error?.code !== "EEXIST") throw error;
    const owner = readRecord(lock);
    if (!recoverStale || !Number.isSafeInteger(owner?.pid) || processAlive(owner.pid)) throw new Error(messages.errorText("tooling.render_measure.workspace_busy", lock));
    assertNoOwnedProcesses(root);
    rmSync(lock);
    fd = openSync(lock, "wx");
  }
  try {
    writeFileSync(fd, JSON.stringify({ pid: process.pid, startedAt: new Date().toISOString() }));
    return await operation(root);
  } finally {
    closeSync(fd);
    rmSync(lock, { force: true });
  }
}

/** @param {string} path */
export async function cleanWorkspace(path) {
  if (!existsSync(path)) return;
  await withWorkspaceLock(path, (root) => {
    assertNoOwnedProcesses(root);
    for (const entry of readdirSync(root)) {
      if (entry !== STORAGE.workspaceLock) rmSync(join(root, entry), BUILD_DIRECTORY_REMOVAL);
    }
  }, true);
  // A concurrently started session may have acquired the lock after cleanup. Never remove its contents.
  try {
    rmdirSync(path);
  } catch (error) {
    if (error?.code !== "ENOTEMPTY" && error?.code !== "ENOENT") throw error;
  }
}
