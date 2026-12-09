/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import { ApplicationFailure } from "../config/shared/messages/failure";

export function runUpdateTool(executable: string, args: string[], input?: string): string {
  const result = spawnSync(executable, args, {
    encoding: "utf8",
    windowsHide: true,
    shell: false,
    stdio: [input === undefined ? "ignore" : "pipe", "pipe", "pipe"],
    input
  });
  if (result.error || result.status !== 0) throw new ApplicationFailure({ id: "error.updates.apply" }, result.error?.message ?? (result.stderr?.trim() || `${executable}: ${result.status}`));
  return result.stdout;
}
