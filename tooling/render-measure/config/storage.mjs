/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const mib = 1024 * 1024;

export const STORAGE = Object.freeze({
  compressedSuffix: ".gz",
  traceBytes: 32 * mib,
  decodedTraceBytes: 256 * mib,
  sessionBytes: 512 * mib,
  retainedBytes: 1024 * mib,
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

export const ARCHIVE = Object.freeze({
  suffix: ".zip",
  temporarySuffix: ".partial.zip",
  windows: {
  command: "tar.exe",
  probe: ["--version"],
  list: "-tf",
  extract: "-xOf",
  create: ["-a", "-cf"]
},
  posix: {
  command: "zip",
  probe: ["-v"],
  reader: "unzip",
  readerProbe: ["-v"],
  list: "-Z1",
  extract: "-p",
  create: ["-q", "-r"]
}
});
