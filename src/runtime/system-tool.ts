/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawnSync } from "node:child_process";
import type { ErrorId, ParameterlessMessageId } from "../config/shared/messages/types";
import { ApplicationFailure } from "../config/shared/messages/failure";

export function runSystemTool(executable: string, args: string[], failure: ErrorId & ParameterlessMessageId): string {
  const result = spawnSync(executable, args, {
    encoding: "utf8",
    windowsHide: true,
    shell: false,
    stdio: ["ignore", "pipe", "pipe"]
  });
  if (result.error || result.status !== 0) throw new ApplicationFailure({ id: failure }, result.error?.message ?? (result.stderr?.trim() || `${executable}: ${result.status}`));
  return result.stdout;
}

export function runUpdateTool(executable: string, args: string[]): string {
  return runSystemTool(executable, args, "error.updates.apply");
}
