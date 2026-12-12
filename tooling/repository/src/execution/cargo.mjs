/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { statSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { CARGO_EXECUTION, RUSTFMT_EXECUTION } from "../../config/cargo.mjs";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import { run } from "./process.mjs";

/**
 * @overload
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptionsWithStringEncoding} options
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
/**
 * @overload
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
/**
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
export function runCargo(args, options = {}) {
  return runRustTool(CARGO_EXECUTION, args, options);
}

/**
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptionsWithStringEncoding} options
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
export function runRustfmt(args, options) {
  return runRustTool(RUSTFMT_EXECUTION, args, options);
}

/**
 * @overload
 * @param {{command: string, overrideEnvironment: string}} tool
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptionsWithStringEncoding} options
 * @returns {import("node:child_process").SpawnSyncReturns<string>}
 */
/**
 * @overload
 * @param {{command: string, overrideEnvironment: string}} tool
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} options
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
/**
 * @param {{command: string, overrideEnvironment: string}} tool
 * @param {string[]} args
 * @param {import("node:child_process").SpawnSyncOptions} options
 * @returns {import("node:child_process").SpawnSyncReturns<string | Buffer>}
 */
function runRustTool(tool, args, options) {
  const environment = options.env ?? process.env;
  const override = environment[tool.overrideEnvironment];

  try {
    return run(override || tool.command, args, options);
  } catch (error) {
    if (override || !(error instanceof Error) || !(error.cause instanceof Error) || !("code" in error.cause) || error.cause.code !== CARGO_EXECUTION.notFound) throw error;

    const home = environment[CARGO_EXECUTION.homeEnvironment] || join(homedir(), CARGO_EXECUTION.homeDirectory);
    const extension = process.platform === "win32" ? CARGO_EXECUTION.windowsExtension : "";
    const directory = typeof options.cwd === "string" ? options.cwd : options.cwd ? fileURLToPath(options.cwd) : PROJECT_ROOT;
    const executable = resolve(directory, home, CARGO_EXECUTION.binaryDirectory, `${tool.command}${extension}`);

    if (!statSync(executable, { throwIfNoEntry: false })?.isFile()) throw error;

    return run(executable, args, options);
  }
}
