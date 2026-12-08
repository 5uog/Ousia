/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join, posix, win32 } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { readFileSync, readdirSync, readlinkSync, realpathSync } from "node:fs";
import { BUILD_PROCESS_POLICY } from "../config/process.mjs";
import { distribution } from "./distribution/distribution.mjs";
import { DEPENDENCY_DIRECTORY } from "../../repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../repository/config/manifest.mjs";
import { absolute, requirePath } from "../../repository/src/filesystem/paths.mjs";
import { run } from "../../repository/src/execution/process.mjs";
import messages from "../../messages/src/catalog.cjs";

const windowsPath = (path) => win32.normalize(path).toLowerCase();

/**
 * @param {{Name: string, ExecutablePath?: string | null}[]} processes
 * @param {string} product
 * @param {string[]} executables
 */
export function hasActiveApplication(processes, product, executables) {
  const productExecutable = `${product}.exe`.toLowerCase();
  const expected = new Set(executables.map(windowsPath));
  return processes.some(({ Name, ExecutablePath }) => Name.toLowerCase() === productExecutable || (ExecutablePath && expected.has(windowsPath(ExecutablePath))));
}

/** @param {string} path */
function pathAliases(path) {
  try {
    return [path, realpathSync.native(path)];
  } catch {
    return [path];
  }
}

function executablePaths() {
  const electron = absolute(BUILD_PROCESS_POLICY.electronExecutables[process.platform]);
  const paths = [electron, absolute(distribution().executable)];
  return paths.flatMap(pathAliases);
}

function windowsProcesses() {
  const policy = BUILD_PROCESS_POLICY;
  const query = readFileSync(requirePath(policy.queryScript), "utf8");
  const result = run(policy.command, [...policy.args, query], { encoding: "utf8", stdio: "pipe", timeout: policy.timeoutMs });
  let processes;

  try {
    processes = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(messages.errorText("tooling.build.process_inventory"), { cause: error });
  }

  if (!Array.isArray(processes) || !processes.every((entry) => entry && typeof entry.Name === "string" && (entry.ExecutablePath === null || entry.ExecutablePath === undefined || typeof entry.ExecutablePath === "string"))) throw new Error(messages.errorText("tooling.build.process_inventory"));
  return processes;
}

/**
 * @param {string[]} processes
 * @param {string[]} executables
 * @param {string} platform
 */
export function hasActivePosixApplication(processes, executables, platform) {
  const expected = new Set(executables.map((path) => posix.normalize(path)));
  const macBundle = `/${PRODUCT_NAME}.app/Contents/MacOS/${PRODUCT_NAME}`;
  return processes.some((path) => expected.has(posix.normalize(path)) || (platform === "darwin" && path.endsWith(macBundle)));
}

function posixProcesses() {
  if (process.platform === "darwin") {
    const { command, args } = BUILD_PROCESS_POLICY.macInventory;
    const result = run(command, args, { encoding: "utf8", stdio: "pipe", timeout: BUILD_PROCESS_POLICY.timeoutMs });
    return result.stdout.split(/\r?\n/u).map((line) => line.trim()).filter(Boolean);
  }

  const root = BUILD_PROCESS_POLICY.linuxInventory;

  return readdirSync(root).filter((entry) => /^\d+$/u.test(entry)).flatMap((entry) => {
    try {
      return [readlinkSync(join(root, entry, "exe"))];
    } catch {
      return [];
    }
  });
}

function activeApplication() {
  const executables = executablePaths();
  if (process.platform === "win32") return hasActiveApplication(windowsProcesses(), PRODUCT_NAME, executables);
  return hasActivePosixApplication(posixProcesses(), executables, process.platform);
}

/**
 * @param {string[]} executables
 * @param {string[]} roots
 * @param {string} platform
 */
export function dependencyExecutables(executables, roots, platform) {
  const path = platform === "win32" ? win32 : posix;

  return [...new Set(executables.filter((executable) => roots.some((root) => {
    const relative = path.relative(root, executable);
    return relative !== "" && relative !== ".." && !relative.startsWith(`..${path.sep}`) && !path.isAbsolute(relative);
  })))];
}

function probeActiveApplication() {
  try {
    return activeApplication();
  } catch (error) {
    console.error(messages.errorText("tooling.build.process_probe", PRODUCT_NAME, error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
}

function rejectActiveApplication() {
  console.error(messages.errorText("tooling.build.application_running", PRODUCT_NAME));
  process.exit(1);
}

export function requireBuildIdle() {
  if (probeActiveApplication()) rejectActiveApplication();
}

export function requireDependencyIdle() {
  requireBuildIdle();

  try {
    const executables = process.platform === "win32" ? windowsProcesses().flatMap(({ ExecutablePath }) => typeof ExecutablePath === "string" && ExecutablePath ? [ExecutablePath] : []) : posixProcesses();
    const active = dependencyExecutables(executables, pathAliases(absolute(DEPENDENCY_DIRECTORY)), process.platform);
    if (active.length) throw new Error(messages.errorText("tooling.dependencies.active_processes", DEPENDENCY_DIRECTORY, active.join("\n")));
  } catch (error) {
    console.error(messages.errorText("tooling.dependencies.preflight_failed", error instanceof Error ? error.message : String(error)));
    process.exit(1);
  }
}

export async function waitForBuildIdle() {
  const { restartWaitMs, restartPollMs } = BUILD_PROCESS_POLICY;
  const deadline = Date.now() + restartWaitMs;
  while (probeActiveApplication()) {
    if (Date.now() >= deadline) rejectActiveApplication();

    await delay(restartPollMs);
  }
}
