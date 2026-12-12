/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const distributionCases = {
  distributionWindows: {
    platform: /** @type {const} */ ("win32"),
    architecture: /** @type {const} */ ("x64"),
    expectedArgs: () => ["--win", "--x64", "--publish", "never"],
    artifactDirectory: "dist",
    unpackedDirectory: "win-unpacked",
    resourceDirectory: "resources",
    expectedRustTarget: /** @type {const} */ ("x86_64-pc-windows-msvc"),
    excludedChangelog: "CHANGELOG.md"
  },

  distributionMacos: {
    archRustTargetDirectoryCases: () => [
      ["x64", "x86_64-apple-darwin", "mac"],
      ["arm64", "aarch64-apple-darwin", "mac-arm64"]
    ],
    platform: /** @type {const} */ ("darwin"),
    platformArgument: "--mac",
    publicationArgument: "--publish",
    publicationDisabled: "never",
    artifactDirectory: "dist",
    installerTarget: "pkg",
    bundleContentsDirectory: "Contents",
    bundleResourceDirectory: "Resources"
  },

  distributionLinux: {
    archRustTargetDirectoryCases: () => [
      ["x64", "x86_64-unknown-linux-gnu", "linux-unpacked"],
      ["arm64", "aarch64-unknown-linux-gnu", "linux-arm64-unpacked"]
    ],
    platform: /** @type {const} */ ("linux"),
    artifactDirectory: "dist",
    installerTarget: "AppImage",
    resourceDirectory: "resources"
  },

  distributionUnsupported: { windowsPlatform: /** @type {const} */ ("win32"), unsupportedWindowsArchitecture: /** @type {const} */ ("arm64"), unsupportedPlatform: /** @type {const} */ ("freebsd"), supportedArchitecture: /** @type {const} */ ("x64") },

  distributionProcessInventory: {
    windowsElectronPath: /** @type {const} */ ("C:\\Project\\node_modules\\electron\\dist\\electron.exe"),
    windowsProcessName: "electron.exe",
    foreignWindowsProcesses: () => [
      { Name: "electron.exe", ExecutablePath: "C:\\Elsewhere\\electron.exe" }
    ],
    macElectronPath: /** @type {const} */ ("/Project/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"),
    macPlatform: "darwin",
    foreignMacProcesses: () => ["/Elsewhere/Electron"],
    matchingLinuxProcesses: () => ["/project/electron"],
    linuxExecutablePaths: () => ["/project/electron"],
    linuxPlatform: "linux",
    foreignLinuxProcesses: () => ["/elsewhere/electron"]
  },

  distributionDependencyTree: {
    windowsDependencyRoot: /** @type {const} */ ("C:\\Project\\node_modules"),
    foreignWindowsDependency: "C:\\Elsewhere\\node_modules\\esbuild.exe",
    windowsSiblingDependency: "C:\\Project\\node_modules-other\\esbuild.exe",
    differentDriveDependency: "D:\\Project\\node_modules\\esbuild.exe",
    windowsPlatform: "win32",
    platformCases: () => ["darwin", "linux"],
    resolvedNativeDependency: /** @type {const} */ ("/real/project/node_modules/@esbuild/native/bin/esbuild"),
    posixSiblingDependency: "/project/node_modules-other/bin/esbuild",
    foreignPosixDependency: "/elsewhere/node_modules/bin/esbuild",
    posixDependencyRoots: () => ["/project/node_modules", "/real/project/node_modules"],
    emptyProcessInventory: () => [],
    emptySelection: () => []
  },

  distributionVersionPolicy: {
    validReleaseVersions: () => ["0.1.1", "0.1.1-rc.4", "0.1.1-rc.4.1", "0.1.1-rc.5", "0.1.1-rc.5.1"],
    invalidReleaseVersions: () => ["0.1.1-rc.0", "0.1.1-rc.04", "0.1.1-rc.4.0", "0.1.1-rc.4.01", "0.1.1-rc.4.1.1", "00.1.1", "0.1.1-rc.4+patch.1"]
  }
};
