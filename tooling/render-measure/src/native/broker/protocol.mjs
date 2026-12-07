/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, readFileSync, renameSync, writeFileSync, lstatSync, realpathSync } from "node:fs";
import { basename, join, dirname } from "node:path";
import { randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { BROKER } from "../../../config/native-broker.mjs";
import messages from "../../../../messages/src/catalog.cjs";

/** @param {string} directory @param {string} name @param {any} value */
export function writeAtomic(directory, name, value) {
  const destination = join(directory, name);
  const temporary = `${destination}.${randomUUID()}.tmp`;
  writeFileSync(temporary, JSON.stringify(value), { flag: "wx" });
  renameSync(temporary, destination);
}

/** @param {string} directory @param {string} name */
export function readMessage(directory, name) {
  const path = join(directory, name);
  if (!existsSync(path)) return null;
  const stat = lstatSync(path);
  if (!stat.isFile() || stat.isSymbolicLink()) throw new Error(messages.errorText("tooling.render_measure.invalid", name));
  return JSON.parse(readFileSync(path, "utf8"));
}

/** @param {string} directory @param {string} name */
export function safeChildDirectory(directory, name) {
  if (!name || name === "." || name === ".." || basename(name) !== name) throw new Error(messages.errorText("tooling.render_measure.invalid", name));
  const path = join(directory, name);
  const stat = lstatSync(path);
  const resolved = realpathSync(path);
  if (!stat.isDirectory() || stat.isSymbolicLink() || dirname(resolved) !== realpathSync(directory)) throw new Error(messages.errorText("tooling.render_measure.invalid", name));
  return resolved;
}

/** @param {string} directory @param {string} name @param {number} timeout */
export async function awaitMessage(directory, name, timeout) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    const result = readMessage(directory, name);
    if (result !== null) return result;
    await delay(BROKER.pollMs);
  }
  throw new Error(messages.errorText("tooling.render_measure.unavailable", name));
}

/** @param {number} sequence */
export function requestName(sequence) {
  return `${BROKER.requestPrefix}${sequence}${BROKER.jsonSuffix}`;
}

/** @param {number} sequence */
export function responseName(sequence) {
  return `${BROKER.responsePrefix}${sequence}${BROKER.jsonSuffix}`;
}
