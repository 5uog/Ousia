/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import { NATIVE } from "../../config/contract.mjs";
import { diagnostic } from "../files.mjs";

/** @param {string} command @param {string[]} args */
export function probe(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", windowsHide: true, timeout: NATIVE.probeTimeoutMs });
  return { command, args, status: result.status, signal: result.signal, stdout: result.stdout, stderr: result.stderr, error: result.error ? diagnostic(result.error) : null };
}
