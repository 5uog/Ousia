/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const ARCHIVE = Object.freeze({
  suffix: ".tar.xz",
  temporarySuffix: ".partial.tar.xz",
  legacySuffix: ".zip",
  targetDivisor: 6,
  magic: [0xfd, 0x37, 0x7a, 0x58, 0x5a, 0x00],
  probePrefix: ".archive-probe-",
  probeFile: "probe.txt",
  probeBytes: 64 * 1024,
  probeText: "Ousia rendering measurement archive verification\n",
  streamTarget: "-",
  rootEntry: ".",
  list: "-tf",
  extract: "-xOf",
  create: "-cJf",
  directoryOption: "-C",
  ignoredEnvironment: ["TAR_OPTIONS", "XZ_DEFAULTS", "XZ_OPT"],
  windows: {
    command: "tar.exe",
    options: ["--options", "xz:compression-level=9"]
  },
  macos: {
    command: "tar",
    options: ["--options", "xz:compression-level=9"]
  },
  linux: {
    command: "tar",
    options: [],
    environment: { XZ_OPT: "-9 -T1" }
  }
});
