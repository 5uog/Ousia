/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { RUST_FORMAT } from "../config/format/rust.mjs";
import { COMMANDS, DEPENDENCY_CHECK, DISPATCHER, GATE_RUNNER } from "../config/commands.mjs";
import { readJson } from "../../../shared/project/metadata/manifest.mjs";
import { requirePath } from "../../../shared/project/filesystem/paths.mjs";
import { spawnCommand } from "../../../shared/project/execution/process.mjs";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../../shared/project/config/paths.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export function commandEntrypoints() {
  return [DISPATCHER, ...new Set(Object.values(COMMANDS).flatMap((steps) => steps.filter(([command]) => command === "node").map(([, entry]) => entry)))];
}

export function scriptDefinition(name, quality = false) {
  // The editor protocol requires unmodified Rust source on stdout.
  if (name === RUST_FORMAT.editorCommand) return COMMANDS[name][0].join(" ");
  if (quality) return `node ${GATE_RUNNER} ${name}`;
  return `node ${DISPATCHER} ${name}`;
}

export function reportRepositoryCommand(name) {
  const manifest = readJson(MANIFEST_PATH);
  const definition = manifest.scripts[name] ?? scriptDefinition(name);
  sectionBoundary();
  console.log(messages.logText("tooling.command.header", manifest.name, manifest.version, name, definition));
  sectionBoundary();
}

function cliPath(name) {
  const { devDependencies } = readJson(MANIFEST_PATH);
  if (!Object.hasOwn(devDependencies, name)) throw new Error(messages.errorText("tooling.invalid", name));

  const directory = join(DEPENDENCY_DIRECTORY, name);
  const manifest = readJson(join(directory, MANIFEST_PATH));
  const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.[name];

  if (manifest.version !== devDependencies[name] || typeof bin !== "string") throw new Error(messages.errorText("tooling.dependencies.incomplete", name));
  return requirePath(join(directory, bin));
}

export class CommandLaunchError extends Error {
  /** @param {string} command @param {import("node:child_process").SpawnSyncReturns<unknown>} result */
  constructor(command, result) {
    super(messages.errorText("tooling.command", command, result.error?.message ?? result.signal), { cause: result.error });
    this.signal = result.signal;
  }
}

/**
 * @param {string} name
 * @param {string[]} [forwarded]
 * @param {import("node:child_process").SpawnSyncOptions} [options]
 * @param {boolean} [skipDependencyCheck]
 * @param {(args: string[]) => void} [onCommand]
 * @param {string[]} [ancestors]
 */
export function executeCommand(name, forwarded = [], options = {}, skipDependencyCheck = false, onCommand = () => {}, ancestors = []) {
  if (!Object.hasOwn(COMMANDS, name) || ancestors.includes(name)) throw new Error(messages.errorText("tooling.invalid", name));

  const steps = COMMANDS[name];
  let executed = false;

  for (let index = 0; index < steps.length; index += 1) {
    const [command, ...args] = steps[index];
    if (index === steps.length - 1) args.push(...forwarded);
    if (command === "node" && args[0] === DEPENDENCY_CHECK && skipDependencyCheck && name !== "deps:check") continue;

    if (command === "script") {
      const [nested, ...rest] = args;
      reportRepositoryCommand(nested);
      const status = executeCommand(nested, rest, options, skipDependencyCheck, onCommand, [...ancestors, name]);

      if (status !== 0) return status;
      executed = true;
      continue;
    }

    if (command === "npm") {
      if (!process.env.npm_execpath) throw new Error(messages.errorText("tooling.requirement", "npm_execpath"));

      args.unshift(process.env.npm_execpath);
    } else if (command === "cli") args[0] = cliPath(args[0]);
    else if (command !== "node") throw new Error(messages.errorText("tooling.invalid", command));

    if (executed) {
      const destination = Array.isArray(options.stdio) ? options.stdio[1] : options.stdio;
      if (typeof destination === "number") sectionBoundary(destination);
      else if (destination === undefined || destination === "inherit") sectionBoundary();
    }

    onCommand([process.execPath, ...args]);
    const result = spawnCommand(process.execPath, args, options);

    if (result.error || result.status === null) throw new CommandLaunchError(command, result);
    if (result.status !== 0) return result.status;
    executed = true;
  }

  return 0;
}

export function runRepositoryCommand(name, quality = false) {
  reportRepositoryCommand(name);

  if (quality) {
    const result = spawnCommand(process.execPath, [GATE_RUNNER, name]);

    if (result.error || result.status === null) throw new CommandLaunchError(name, result);
    if (result.status !== 0) throw new Error(messages.errorText("tooling.command", name, result.status));
    return;
  }

  const status = executeCommand(name);
  if (status !== 0) throw new Error(messages.errorText("tooling.command", name, status));
}
