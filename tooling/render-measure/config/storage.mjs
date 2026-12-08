/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const mib = 1024 * 1024;
const workspaceClaimPrefix = "claim-";

export const STORAGE = Object.freeze({
  compressedSuffix: ".gz",
  gzipLevel: 9,
  traceBytes: 32 * mib,
  decodedTraceBytes: 256 * mib,
  sessionBytes: 512 * mib,
  retainedBytes: 1024 * mib,
  workspaceLock: "active.json",
  workspaceClaimPrefix,
  workspaceClaimPattern: new RegExp(`^${workspaceClaimPrefix}([1-9]\\d*)-[0-9a-f-]{36}$`, "u"),
  temporaryVariables: ["TEMP", "TMP", "TMPDIR"],
  metadataReserveBytes: 32 * mib,
  freeReserveBytes: 2048 * mib,
  analysisBytes: 16 * mib,
  traceFooterReserveBytes: 256,
  traceCompletionMs: 30000,
  archiveListBytes: 4 * mib,
  nativeCsvBytes: 2 * mib,
  logBytes: 256 * 1024
});
