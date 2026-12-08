/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, createReadStream, createWriteStream, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readSync, readdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { STORAGE } from "../config/storage.mjs";
import { ARCHIVE } from "../config/archive.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { boundedBuffer, directoryBytes, freeBytes } from "./storage.mjs";
import { diagnostic } from "./files.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {string} directory @param {string} [prefix] */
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

/** @param {string} temporary */
function archiveProcess(temporary) {
  const policy = process.platform === "win32" ? ARCHIVE.windows : process.platform === "darwin" ? ARCHIVE.macos : ARCHIVE.linux;
  const env = { ...process.env };
  for (const name of ARCHIVE.ignoredEnvironment) delete env[name];
  for (const name of STORAGE.temporaryVariables) env[name] = temporary;
  if (process.platform !== "win32" && process.platform !== "darwin") Object.assign(env, ARCHIVE.linux.environment);
  return { command: policy.command, options: policy.options, env };
}

/** @param {string} path */
function requireXz(path) {
  const expected = Buffer.from(ARCHIVE.magic), actual = Buffer.alloc(expected.length);
  const fd = openSync(path, "r");
  try {
    if (readSync(fd, actual, 0, actual.length, 0) !== expected.length || !actual.equals(expected)) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
  } finally {
    closeSync(fd);
  }
}

/** @param {string} archive @param {string} results @param {number} limit */
async function createArchive(archive, results, limit) {
  if (!Number.isSafeInteger(limit) || limit <= 0) throw new Error(messages.errorText("tooling.render_measure.storage_budget", archive));
  const { command, options, env } = archiveProcess(dirname(archive));
  const child = spawn(command, [ARCHIVE.create, ARCHIVE.streamTarget, ...options, ARCHIVE.directoryOption, results, ARCHIVE.rootEntry], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const stderr = boundedBuffer(STORAGE.logBytes);
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  /** @type {Promise<{code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic>}>} */
  const closed = new Promise((resolve) => {
    child.once("error", (error) => resolve({ error: diagnostic(error) }));
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  let bytes = 0;
  const budget = new Transform({
    transform(chunk, _encoding, callback) {
      if (bytes + chunk.length > limit) callback(new Error(messages.errorText("tooling.render_measure.storage_budget", archive)));
      else {
        bytes += chunk.length;
        callback(null, chunk);
      }
    }
  });
  try {
    await pipeline(child.stdout, budget, createWriteStream(archive, { flags: "wx" }));
    const outcome = await closed;
    if (outcome.code !== 0 || outcome.error) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ command, outcome, stderr: stderr.bytes().toString("utf8"), limited: stderr.limited })));
    requireXz(archive);
  } catch (error) {
    child.kill();
    await closed;
    throw error;
  }
}

/** @param {string} archive @param {string} results */
export async function verifyArchive(archive, results) {
  requireXz(archive);
  const { command, env } = archiveProcess(dirname(archive));
  const listing = spawnSync(command, [ARCHIVE.list, archive], { encoding: "utf8", maxBuffer: STORAGE.archiveListBytes, windowsHide: true, env });
  if (listing.status !== 0 || listing.error) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
  const entries = listing.stdout.split(/\r?\n/u).filter((name) => name && !name.endsWith("/") && name !== ARCHIVE.rootEntry).map((name) => name.replace(/^\.\//u, ""));
  const expected = new Set(files(results));
  if (entries.length !== expected.size || entries.some((name) => !expected.delete(name))) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
  const hash = createHash("sha256");
  for (const name of entries) for await (const chunk of createReadStream(join(results, name))) hash.update(chunk);
  const actual = createHash("sha256");
  const child = spawn(command, [ARCHIVE.extract, archive], {
    env,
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

/** @param {string} results */
async function originalSize(results) {
  let bytes = 0;
  for (const name of files(results)) {
    const path = join(results, name);
    if (!name.endsWith(STORAGE.compressedSuffix)) {
      bytes += lstatSync(path).size;
      continue;
    }
    let decoded = 0;
    await pipeline(createReadStream(path), createGunzip(), async (source) => {
      for await (const chunk of source) {
        decoded += chunk.length;
        if (decoded > STORAGE.decodedTraceBytes) throw new Error(messages.errorText("tooling.render_measure.storage_budget", path));
      }
    });
    bytes += decoded;
  }
  return bytes;
}

/** @param {string} root */
export async function preflightArchive(root) {
  const directory = mkdtempSync(join(root, ARCHIVE.probePrefix));
  const results = join(directory, CAPTURE.results), archive = join(directory, ARCHIVE.probeFile + ARCHIVE.suffix);
  try {
    mkdirSync(results);
    const sample = Buffer.alloc(ARCHIVE.probeBytes, ARCHIVE.probeText);
    writeFileSync(join(results, ARCHIVE.probeFile), sample);
    await createArchive(archive, results, ARCHIVE.probeBytes);
    await verifyArchive(archive, results);
    if (lstatSync(archive).size * ARCHIVE.targetDivisor > sample.length) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
}

/** @param {string} results @param {string} directory */
export async function archiveSession(results, directory) {
  const archive = `${directory}${ARCHIVE.suffix}`, temporary = `${directory}${ARCHIVE.temporarySuffix}`;
  const stagedBytes = directoryBytes(results);
  const root = dirname(directory);
  const retained = directoryBytes(root), reserve = STORAGE.metadataReserveBytes;
  const available = freeBytes(root) - BigInt(STORAGE.freeReserveBytes + reserve);
  const limit = Math.min(STORAGE.sessionBytes, stagedBytes + reserve, STORAGE.retainedBytes - retained - reserve, Number(available));
  if (results !== join(directory, CAPTURE.results) || existsSync(archive) || existsSync(temporary) || stagedBytes > STORAGE.sessionBytes || limit <= 0) throw new Error(messages.errorText("tooling.render_measure.storage_budget", directory));
  let originalBytes = null, sizeDiagnostic = null;
  try {
    originalBytes = await originalSize(results);
  } catch (error) {
    sizeDiagnostic = diagnostic(error);
  }
  try {
    await createArchive(temporary, results, limit);
    await verifyArchive(temporary, results);
    const archiveBytes = lstatSync(temporary).size;
    renameSync(temporary, archive);
    // A validated archive owns these results. A different session and any unconfirmed execution are untouched.
    rmSync(results, { recursive: true });
    if (!readdirSync(directory).length) rmdirSync(directory);
    return { path: archive, archiveBytes, stagedBytes, originalBytes, sizeDiagnostic, targetMet: originalBytes !== null && originalBytes > 0 && archiveBytes * ARCHIVE.targetDivisor <= originalBytes };
  } finally {
    rmSync(temporary, { force: true });
  }
}
