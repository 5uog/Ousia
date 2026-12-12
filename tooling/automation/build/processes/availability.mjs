/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { setTimeout as delay } from "node:timers/promises";
import { realpathSync } from "node:fs";
import { BUILD_PROCESS_POLICY } from "../config/process.mjs";
import { distribution } from "../distribution/distribution.mjs";
import { DEPENDENCY_DIRECTORY } from "../../../shared/repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../../shared/repository/config/manifest.mjs";
import { absolute } from "../../../shared/repository/filesystem/paths.mjs";
import { windowsProcesses, posixProcesses } from "./inventory.mjs";
import { hasActiveApplication, hasActivePosixApplication, dependencyExecutables } from "./selection.mjs";
import messages from "../../../shared/messages/catalog.cjs";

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

function activeApplication() {
  const executables = executablePaths();
  if (process.platform === "win32") return hasActiveApplication(windowsProcesses(), PRODUCT_NAME, executables);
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
