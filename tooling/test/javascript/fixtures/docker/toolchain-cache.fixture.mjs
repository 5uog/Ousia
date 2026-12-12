/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const toolchainCacheCases = {
  setup: {
    dockerDirectory: /** @type {const} */ ("tooling/docker"),
    joinSecond: "ousia-toolchain-cache-",
    joinSecondRepository: "repository",
    joinSecondCache: "cache",
    joinSecondRustup: "rustup",
    joinSecondBin: "bin",
    joinSecondDiscovery: "discovery",
    joinSecondNpm: "npm",
    joinSecondHome: "home",
    sample: "rust-toolchain.toml",
    execFileSync: "npm",
    execFileSyncSecond: () => ["root", "-g"],
    joinThird: "tar",
    joinSecondNvmrc: ".nvmrc",
    replace: () => /^NPM_TAR_VERSION=.*$/m,
    joinSecondToolchainFixtureSh: "toolchain.fixture.sh",
    chmodSyncSecond: 0o700,
    commandCases: () => ["rustup", "rustc", "cargo", "sleep"],
    joinSecondCargo: "cargo",
    joinSecondLogs: "_logs",
    execFileSyncBash: "bash",
    spawnSync: "bash"
  },

  dockerFreshCache: {
    expectedReaddirSync: () => [],
    expectedStdout: /** @type {const} */ ("infinity\n"),
    expectedReaddirSync2: () => [".ousia-toolchain"],
    joinSecond: "fixture",
    writeFileSyncSecond: "installed"
  },

  dockerUnregisteredCache: { joinSecond: "fixture", writeFileSyncSecond: "unregistered", joinSecondOusiaToolchain: ".ousia-toolchain", expectedReadFileSync: /** @type {const} */ (""), expectedReadFileSyncUnregistered: /** @type {const} */ ("unregistered") }
};
