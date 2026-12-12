/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { readFileSync, readdirSync, readlinkSync } from "node:fs";
import { BUILD_PROCESS_POLICY } from "../config/process.mjs";
import { requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { run } from "../../../shared/repository/execution/process.mjs";
import messages from "../../../shared/messages/catalog.cjs";

export function windowsProcesses() {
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

export function posixProcesses() {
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
