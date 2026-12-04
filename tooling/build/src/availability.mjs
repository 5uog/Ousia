/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { win32 } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { realpathSync } from "node:fs";
import { BUILD_PROCESS_POLICY } from "../config/paths.mjs";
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

function activeApplication() {
  const policy = BUILD_PROCESS_POLICY;
  const electron = absolute(policy.electronExecutable);
  const paths = [electron];
  const executables = paths.flatMap((path) => {
    try {
      return [path, realpathSync.native(path)];
    } catch {
      return [path];
    }
  });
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
  if (process.platform === "win32" && probeActiveApplication()) rejectActiveApplication();
}

export async function waitForBuildIdle() {
  if (process.platform !== "win32") return;
  const { restartWaitMs, restartPollMs } = BUILD_PROCESS_POLICY;
  const deadline = Date.now() + restartWaitMs;
  while (probeActiveApplication()) {
    if (Date.now() >= deadline) rejectActiveApplication();
    await delay(restartPollMs);
  }
}
