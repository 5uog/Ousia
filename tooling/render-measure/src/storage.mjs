/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, lstatSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync, gunzipSync } from "node:zlib";
import { STORAGE } from "../config/storage.mjs";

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
export function compressedPath(path) {
  return `${path}${STORAGE.compressedSuffix}`;
}

/** @param {string} path */
export function readCompressedJson(path) {
  const compressed = compressedPath(path);
  return existsSync(compressed) ? JSON.parse(gunzipSync(readFileSync(compressed)).toString("utf8")) : null;
}

/** @param {string} path @param {any} data */
export function writeCompressedJson(path, data) {
  const bytes = gzipSync(JSON.stringify(data), { level: STORAGE.gzipLevel });
  writeFileSync(compressedPath(path), bytes);
}
