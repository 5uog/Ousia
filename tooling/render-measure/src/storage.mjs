/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { appendFileSync, existsSync, lstatSync, readdirSync, statfsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { STORAGE } from "../config/storage.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {string} path */
export function directoryBytes(path) {
  if (!existsSync(path)) return 0;
  const stat = lstatSync(path);
  if (stat.isSymbolicLink()) return 0;
  if (stat.isFile()) return stat.size;
  if (!stat.isDirectory()) return 0;
  return readdirSync(path).reduce((sum, name) => sum + directoryBytes(join(path, name)), 0);
}

/** @param {string} path */
export function freeBytes(path) {
  const stat = statfsSync(path, { bigint: true });
  if (stat.bsize <= 0n || stat.bavail < 0n) throw new Error(messages.errorText("tooling.render_measure.unavailable", path));
  return stat.bsize * stat.bavail;
}

/** @param {string} root @param {string} [results] @param {string} [execution] @param {number} [additionalReserve] */
export function requireStorage(root, results, execution, additionalReserve = 0) {
  const retained = directoryBytes(root);
  const session = results ? directoryBytes(results) : 0;
  const executionBytes = execution ? directoryBytes(execution) : 0;
  const remaining = Math.min(STORAGE.sessionBytes - session - executionBytes, STORAGE.retainedBytes - retained);
  const reserve = STORAGE.metadataReserveBytes + additionalReserve;
  const free = freeBytes(root);
  if (remaining <= reserve || free < BigInt(STORAGE.freeReserveBytes + reserve + Math.max(0, session))) throw new Error(messages.errorText("tooling.render_measure.storage_budget", JSON.stringify({ retained, session, executionBytes, remaining, freeBytes: free.toString(), root })));
  if (execution && freeBytes(execution) < BigInt(STORAGE.freeReserveBytes + reserve)) throw new Error(messages.errorText("tooling.render_measure.storage_budget", execution));
  return Math.min(STORAGE.traceBytes, remaining - reserve, Number(free - BigInt(STORAGE.freeReserveBytes + reserve + session)));
}

/** @param {string} path */
export function compressedPath(path) {
  return `${path}${STORAGE.compressedSuffix}`;
}

/** @param {string} path */
export function readCompressedJson(path) {
  const compressed = compressedPath(path);
  return existsSync(compressed) ? JSON.parse(gunzipSync(readFileSync(compressed), { maxOutputLength: STORAGE.decodedTraceBytes }).toString("utf8")) : null;
}

/** @param {string} path @param {any} data @param {number} [limit] */
export function writeCompressedJson(path, data, limit = STORAGE.analysisBytes) {
  const bytes = gzipSync(JSON.stringify(data), { level: STORAGE.gzipLevel });
  if (bytes.length > limit) throw new Error(messages.errorText("tooling.render_measure.storage_budget", path));
  writeFileSync(compressedPath(path), bytes);
}

/** @param {number} limit */
export function boundedBuffer(limit) {
  /** @type {Buffer[]} */
  const chunks = [];
  let size = 0, limited = false;
  return {
    /** @param {Buffer} chunk */
    push(chunk) {
      const remaining = limit - size;
      if (chunk.length > remaining) limited = true;
      if (remaining > 0) {
        const part = Buffer.from(chunk.subarray(0, remaining));
        chunks.push(part);
        size += part.length;
      }
    },
    bytes: () => Buffer.concat(chunks, size),
    get limited() {
      return limited;
    }
  };
}

/** @param {string} path @param {Buffer | string} data */
export function appendBoundedLog(path, data) {
  const bytes = typeof data === "string" ? Buffer.from(data) : data;
  const remaining = STORAGE.logBytes - (existsSync(path) ? lstatSync(path).size : 0);
  if (remaining > 0) appendFileSync(path, bytes.subarray(0, remaining));
  return bytes.length > remaining;
}
