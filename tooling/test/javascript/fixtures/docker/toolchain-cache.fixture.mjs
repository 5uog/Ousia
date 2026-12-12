/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const toolchainCacheCases = {
  setup: {
    dockerDirectory: /** @type {const} */ ("tooling/docker"),
    temporaryPrefix: "ousia-toolchain-cache-",
    repositoryDirectory: "repository",
    cacheDirectory: "cache",
    rustupDirectory: "rustup",
    binaryDirectory: "bin",
    discoveryDirectory: "discovery",
    npmDirectory: "npm",
    homeDirectory: "home",
    rustToolchainManifest: "rust-toolchain.toml",
    npmExecutable: "npm",
    globalNpmRootArguments: () => ["root", "-g"],
    tarPackageDirectory: "tar",
    nodeVersionFilename: ".nvmrc",
    tarVersionAssignment: () => /^NPM_TAR_VERSION=.*$/m,
    mockToolchainFilename: "toolchain.fixture.sh",
    executablePermissions: 0o700,
    commandCases: () => ["rustup", "rustc", "cargo", "sleep"],
    cargoCacheDirectory: "cargo",
    npmLogsDirectory: "_logs",
    shellExecutable: "bash",
    shellExecutableForProbe: "bash"
  },

  dockerFreshCache: {
    expectedEmptyCacheEntries: () => [],
    expectedBootstrapOutput: /** @type {const} */ ("infinity\n"),
    expectedRegisteredCacheEntries: () => [".ousia-toolchain"],
    dependencyMarkerFilename: "fixture",
    installedDependencyMarker: "installed"
  },

  dockerUnregisteredCache: { dependencyMarkerFilename: "fixture", unregisteredDependencyMarker: "unregistered", cacheRegistrationFilename: ".ousia-toolchain", expectedRejectedRegistration: /** @type {const} */ (""), expectedUnregisteredDependencyMarker: /** @type {const} */ ("unregistered") }
};
