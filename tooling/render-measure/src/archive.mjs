/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { closeSync, createReadStream, createWriteStream, existsSync, lstatSync, mkdirSync, mkdtempSync, openSync, readSync, readdirSync, renameSync, rmdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { createInterface } from "node:readline";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { STORAGE } from "../config/storage.mjs";
import { ARCHIVE } from "../config/archive.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { directoryBytes } from "./storage.mjs";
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

/** @param {string} archive @param {string} results */
async function createArchive(archive, results) {
  const { command, options, env } = archiveProcess(dirname(archive));
  const child = spawn(command, [ARCHIVE.create, ARCHIVE.streamTarget, ...options, ARCHIVE.directoryOption, results, ARCHIVE.rootEntry], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const stderr = [];
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  /** @type {Promise<{code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic>}>} */
  const closed = new Promise((resolve) => {
    child.once("error", (error) => resolve({ error: diagnostic(error) }));
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  try {
    await pipeline(child.stdout, createWriteStream(archive, { flags: "wx" }));
    const outcome = await closed;
    if (outcome.code !== 0 || outcome.error) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ command, outcome, stderr: Buffer.concat(stderr).toString("utf8") })));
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
  const listing = spawn(command, [ARCHIVE.list, archive], {
    windowsHide: true,
    env,
    stdio: ["ignore", "pipe", "ignore"]
  });
  const listed = new Promise((resolve) => {
    listing.once("error", () => resolve(false));
    listing.once("close", (code) => resolve(code === 0));
  });
  const entries = [];
  for await (const name of createInterface({ input: listing.stdout, crlfDelay: Infinity })) {
    if (name && !name.endsWith("/") && name !== ARCHIVE.rootEntry) entries.push(name.replace(/^\.\//u, ""));
  }
  if (!(await listed)) throw new Error(messages.errorText("tooling.render_measure.invalid", archive));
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
    await createArchive(archive, results);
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
  if (results !== join(directory, CAPTURE.results) || existsSync(archive) || existsSync(temporary)) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
  let originalBytes = null, sizeDiagnostic = null;
  try {
    originalBytes = await originalSize(results);
  } catch (error) {
    sizeDiagnostic = diagnostic(error);
  }
  try {
    await createArchive(temporary, results);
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
