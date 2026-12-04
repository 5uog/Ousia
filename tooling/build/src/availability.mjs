/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join, posix, win32 } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { readdirSync, readlinkSync, realpathSync } from "node:fs";
import { BUILD_PROCESS_POLICY } from "../config/paths.mjs";
import { distribution } from "./distribution.mjs";
import { PRODUCT_NAME } from "../../repository/src/manifest.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { run } from "../../repository/src/process.mjs";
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

function executablePaths() {
  const electron = absolute(BUILD_PROCESS_POLICY.electronExecutables[process.platform]);
  const paths = [electron, absolute(distribution().executable)];
  return paths.flatMap((path) => {
    try {
      return [path, realpathSync.native(path)];
    } catch {
      return [path];
    }
  });
}

function activeWindowsApplication(executables) {
  const policy = BUILD_PROCESS_POLICY;
  const result = run(policy.command, [...policy.args, policy.query], { encoding: "utf8", stdio: "pipe", timeout: policy.timeoutMs });
  let processes;

  try {
    processes = JSON.parse(result.stdout);
  } catch (error) {
    throw new Error(messages.errorText("tooling.build.process_inventory"), { cause: error });
  }

  if (!Array.isArray(processes) || !processes.every((entry) => entry && typeof entry.Name === "string" && (entry.ExecutablePath === null || entry.ExecutablePath === undefined || typeof entry.ExecutablePath === "string"))) throw new Error(messages.errorText("tooling.build.process_inventory"));
  return hasActiveApplication(processes, PRODUCT_NAME, executables);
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
  if (process.platform === "win32") return activeWindowsApplication(executables);
  return hasActivePosixApplication(posixProcesses(), executables, process.platform);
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

export async function waitForBuildIdle() {
  const { restartWaitMs, restartPollMs } = BUILD_PROCESS_POLICY;
  const deadline = Date.now() + restartWaitMs;
  while (probeActiveApplication()) {
    if (Date.now() >= deadline) rejectActiveApplication();
    await delay(restartPollMs);
  }
}
