/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const GIT = Object.freeze({
  command: "git",
  root: ["rev-parse", "--show-toplevel"],
  revision: ["rev-parse", "HEAD"],
  status: ["status", "--porcelain", "--untracked-files=normal"],
  tracked: ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
  blobHash: "sha1",
  patchApply: ["apply", "--whitespace=error"],
  patchInventory: ["--numstat", "-z"],
  patchCheck: ["--check"],
  metadataTimeout: 5000
});

export const GITHUB_ENVIRONMENT = Object.freeze({ repository: "GITHUB_REPOSITORY", revision: "GITHUB_SHA", event: "GITHUB_EVENT_NAME", eventPath: "GITHUB_EVENT_PATH", ref: "GITHUB_REF", runId: "GITHUB_RUN_ID", output: "GITHUB_OUTPUT" });
