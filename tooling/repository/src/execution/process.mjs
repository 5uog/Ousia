/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import { TERMINAL_SESSION } from "../../../terminal/config/presentation.mjs";
import { terminalChildEnvironment } from "../../../terminal/src/colors.mjs";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

/**
 * @param {string} command
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 */
export function spawnCommand(command, args, options = {}) {
  const stdio = options.stdio ?? "inherit";
  const stdout = Array.isArray(stdio) ? stdio[1] ?? "pipe" : stdio;
  const env = options.env ?? process.env;
  const captured = stdout === "pipe" || stdout === "overlapped";
  const commandEnvironment = captured && env[TERMINAL_SESSION.environment] === TERMINAL_SESSION.active ? terminalChildEnvironment(env, false) : env;

  return spawnSync(command, args, { cwd: PROJECT_ROOT, windowsHide: true, stdio, ...options, env: commandEnvironment });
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
    throw new Error(messages.errorText("tooling.command", command, reason), { cause: result.error });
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
