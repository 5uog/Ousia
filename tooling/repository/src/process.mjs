/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import { PROJECT_ROOT } from "../config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

/**
 * @param {string} command
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 */
export function spawnCommand(command, args, options = {}) {
  return spawnSync(command, args, { cwd: PROJECT_ROOT, windowsHide: true, stdio: "inherit", ...options });
}

/**
 * @overload
 * @param {string} command
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptionsWithStringEncoding} options
 * @param {readonly number[]} [acceptedStatuses]
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
/**
 * @overload
 * @param {string} command
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 * @param {readonly number[]} [acceptedStatuses]
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
/**
 * @param {string} command
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 * @param {readonly number[]} [acceptedStatuses]
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
export function run(command, args, options = {}, acceptedStatuses = [0]) {
  const result = spawnCommand(command, args, options);

  if (result.error || result.status === null || !acceptedStatuses.includes(result.status)) {
    const reason = result.error?.message ?? result.signal ?? result.status;
    throw new Error(messages.errorText("tooling.command", command, reason));
  }

  return result;
}

export function runChecks(checks) {
  const failures = [];

  for (const check of checks) {
    try {
      check();
    } catch (error) {
      failures.push(error);
    }
  }

  if (failures.length) throw new AggregateError(failures);
}

export function npmCommand(args, options) {
  const npm = process.env.npm_execpath;

  if (!npm) {
    throw new Error(messages.errorText("tooling.requirement", "npm_execpath"));
  }

  return run(process.execPath, [npm, ...args], options);
}

export function npmRun(script, options, args = []) {
  return npmCommand(["run", script, ...(args.length ? ["--", ...args] : [])], options);
}
