/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { execFileSync } from "node:child_process";
import { realpathSync } from "node:fs";
import { GIT } from "../../../shared/repository/config/git.mjs";
import { PROJECT_ROOT } from "../../../shared/repository/config/paths.mjs";

export function buildMetadata() {
  const git = (args) => execFileSync(GIT.command, args, {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    timeout: GIT.metadataTimeout,
    stdio: ["ignore", "pipe", "ignore"]
  }).trim();
  let gitCommit = null;
  let sourceDirty = null;
  try {
    if (realpathSync(git(GIT.root)) === realpathSync(PROJECT_ROOT)) {
      gitCommit = git(GIT.revision) || null;
      sourceDirty = git(GIT.status).length > 0;
    }
  } catch {
    // Source archives need not include Git metadata.
  }

  return { gitCommit, sourceDirty, compiledAt: new Date().toISOString() };
}
