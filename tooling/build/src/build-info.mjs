/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { execFileSync } from "node:child_process";
import { PROJECT_ROOT } from "../../repository/config/paths.mjs";

const GIT = Object.freeze({
  command: "git",
  revision: ["rev-parse", "HEAD"],
  status: ["status", "--porcelain"],
  timeout: 5000
});

export function buildMetadata() {
  const git = (args) => execFileSync(GIT.command, args, {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    timeout: GIT.timeout,
    stdio: ["ignore", "pipe", "ignore"]
  }).trim();
  let gitCommit = null;
  let sourceDirty = null;
  try {
    gitCommit = git(GIT.revision) || null;
    sourceDirty = git(GIT.status).length > 0;
  } catch {
    // Source archives need not include Git metadata.
  }

  return { gitCommit, sourceDirty, compiledAt: new Date().toISOString() };
}
