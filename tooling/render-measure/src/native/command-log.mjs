/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { STORAGE } from "../../config/storage.mjs";
import { NATIVE } from "../../config/contract.mjs";
import { diagnostic } from "../files.mjs";

export function stamp() {
  return { monotonicNs: process.hrtime.bigint().toString(), wallMs: Date.now() };
}

/** @param {string} directory @param {string} label @param {string} command @param {string[]} args @param {number} [timeout] */
export function runLogged(directory, label, command, args, timeout = NATIVE.probeTimeoutMs) {
  const before = stamp();
  const result = spawnSync(command, args, { windowsHide: true, timeout, maxBuffer: STORAGE.logBytes });
  const after = stamp();
  if (result.stdout) writeFileSync(join(directory, `${label}${RAW_NATIVE.stdoutSuffix}`), result.stdout);
  if (result.stderr) writeFileSync(join(directory, `${label}${RAW_NATIVE.stderrSuffix}`), result.stderr);
  return { command, args, before, after, status: result.status, signal: result.signal, error: result.error ? diagnostic(result.error) : null };
}
