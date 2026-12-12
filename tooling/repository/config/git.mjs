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
  metadataTimeout: 5000
});
