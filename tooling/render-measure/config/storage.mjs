/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const workspaceClaimPrefix = "claim-";

export const STORAGE = Object.freeze({
  compressedSuffix: ".gz",
  gzipLevel: 9,
  workspaceLock: "active.json",
  workspaceClaimPrefix,
  workspaceClaimPattern: new RegExp(`^${workspaceClaimPrefix}([1-9]\\d*)-[0-9a-f-]{36}$`, "u"),
  temporaryVariables: ["TEMP", "TMP", "TMPDIR"],
  traceCompletionMs: 30000
});
