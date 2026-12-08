/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync, lstatSync, readdirSync, renameSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { STORAGE, ARCHIVE } from "../config/storage.mjs";
import { directoryBytes, freeBytes } from "./storage.mjs";
import messages from "../../messages/src/catalog.cjs";
import { run } from "../../repository/src/process.mjs";

function files(directory, prefix = "") {
  /** @type {string[]} */
  const result = [];
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const name = `${prefix}${entry.name}`;
    if (entry.isDirectory()) result.push(...files(join(directory, entry.name), `${name}/`));
    else if (entry.isFile()) result.push(name);
    else throw new Error(messages.errorText("tooling.render_measure.invalid", name));
  }
  return result;
}

/** @param {string} archive @param {string} results */
export async function verifyArchive(archive, results) {
  const windows = process.platform === "win32";
  const command = windows ? ARCHIVE.windows.command : ARCHIVE.posix.reader;
  const listing = spawnSync(command, [windows ? ARCHIVE.windows.list : ARCHIVE.posix.list, archive], { encoding: "utf8", maxBuffer: STORAGE.archiveListBytes, windowsHide: true });
  if (listing.status !== 0 || listing.error) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
  const entries = listing.stdout.split(/\r?\n/u).filter((name) => name && !name.endsWith("/") && name !== ".").map((name) => name.replace(/^\.\//u, ""));
  const expected = new Set(files(results));
  if (entries.length !== expected.size || entries.some((name) => !expected.delete(name))) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
  const hash = createHash("sha256");
  for (const name of entries) for await (const chunk of createReadStream(join(results, name))) hash.update(chunk);
  const actual = createHash("sha256");
  const child = spawn(command, [windows ? ARCHIVE.windows.extract : ARCHIVE.posix.extract, archive], {
    windowsHide: true,
    stdio: ["ignore", "pipe", "ignore"]
  });
  const closed = new Promise((resolve) => {
    child.once("error", () => resolve(false));
    child.once("close", (code) => resolve(code === 0));
  });
  for await (const chunk of child.stdout) actual.update(chunk);
  if (!(await closed) || actual.digest("hex") !== hash.digest("hex")) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
}

/** @param {string} results @param {string} directory */
export async function archiveSession(results, directory) {
  const archive = `${directory}${ARCHIVE.suffix}`, temporary = `${directory}${ARCHIVE.temporarySuffix}`;
  const size = directoryBytes(results);
  const root = dirname(directory);
  if (existsSync(archive) || existsSync(temporary) || size > STORAGE.sessionBytes || directoryBytes(root) + size + STORAGE.metadataReserveBytes > STORAGE.retainedBytes || freeBytes(root) < BigInt(STORAGE.freeReserveBytes + size + STORAGE.metadataReserveBytes)) throw new Error(messages.errorText("tooling.render_measure.storage_budget", directory));
  try {
    if (process.platform === "win32") run(ARCHIVE.windows.command, [...ARCHIVE.windows.create, temporary, "-C", results, "."]);
    else run(ARCHIVE.posix.command, [...ARCHIVE.posix.create, temporary, "."], { cwd: results });
    if (lstatSync(temporary).size > size + STORAGE.metadataReserveBytes) throw new Error(messages.errorText("tooling.render_measure.storage_budget", temporary));
    await verifyArchive(temporary, results);
    renameSync(temporary, archive);
    // Only the verified session's original results are disposable. Other sessions remain intact.
    rmSync(results, { recursive: true });
    return archive;
  } finally {
    rmSync(temporary, { force: true });
  }
}
