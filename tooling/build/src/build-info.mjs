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
const BUILD_NUMBER_ENVIRONMENTS = ["BUILD_NUMBER", "TRAVIS_BUILD_NUMBER", "APPVEYOR_BUILD_NUMBER", "CIRCLE_BUILD_NUM", "BUILD_BUILDNUMBER", "CI_PIPELINE_IID"];

export function buildNumber() {
  return BUILD_NUMBER_ENVIRONMENTS.map((name) => process.env[name]?.trim()).find(Boolean) ?? null;
}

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

  return { number: buildNumber(), gitCommit, sourceDirty, compiledAt: new Date().toISOString() };
}
