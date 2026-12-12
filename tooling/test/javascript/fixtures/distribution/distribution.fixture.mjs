/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const distributionCases = {
  distributionWindows: {
    distribution: /** @type {const} */ ("win32"),
    distributionSecond: /** @type {const} */ ("x64"),
    expectedArgs: () => ["--win", "--x64", "--publish", "never"],
    join: "dist",
    joinSecond: "win-unpacked",
    joinThird: "resources",
    expectedRustTarget: /** @type {const} */ ("x86_64-pc-windows-msvc"),
    includes: "CHANGELOG.md"
  },

  distributionMacos: {
    archRustTargetDirectoryCases: () => [
      ["x64", "x86_64-apple-darwin", "mac"],
      ["arm64", "aarch64-apple-darwin", "mac-arm64"]
    ],
    distribution: /** @type {const} */ ("darwin"),
    expectedArgs: "--mac",
    expectedArgsPublish: "--publish",
    expectedArgsNever: "never",
    join: "dist",
    target: "pkg",
    joinFourth: "Contents",
    joinFifth: "Resources"
  },

  distributionLinux: {
    archRustTargetDirectoryCases: () => [
      ["x64", "x86_64-unknown-linux-gnu", "linux-unpacked"],
      ["arm64", "aarch64-unknown-linux-gnu", "linux-arm64-unpacked"]
    ],
    distribution: /** @type {const} */ ("linux"),
    join: "dist",
    target: "AppImage",
    joinThird: "resources"
  },

  distributionUnsupported: { distribution: /** @type {const} */ ("win32"), distributionSecond: /** @type {const} */ ("arm64"), distributionFreebsd: /** @type {const} */ ("freebsd"), distributionSecondX64: /** @type {const} */ ("x64") },

  distributionProcessInventory: {
    windows: /** @type {const} */ ("C:\\Project\\node_modules\\electron\\dist\\electron.exe"),
    name: "electron.exe",
    hasActiveApplication: () => [
      { Name: "electron.exe", ExecutablePath: "C:\\Elsewhere\\electron.exe" }
    ],
    mac: /** @type {const} */ ("/Project/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron"),
    hasActivePosixApplicationThird: "darwin",
    hasActivePosixApplication: () => ["/Elsewhere/Electron"],
    hasActivePosixApplication2: () => ["/project/electron"],
    hasActivePosixApplicationSecond: () => ["/project/electron"],
    hasActivePosixApplicationThirdLinux: "linux",
    hasActivePosixApplication3: () => ["/elsewhere/electron"]
  },

  distributionDependencyTree: {
    root: /** @type {const} */ ("C:\\Project\\node_modules"),
    dependencyExecutables: "C:\\Elsewhere\\node_modules\\esbuild.exe",
    dependencyExecutables2: "C:\\Project\\node_modules-other\\esbuild.exe",
    dependencyExecutables3: "D:\\Project\\node_modules\\esbuild.exe",
    dependencyExecutablesThird: "win32",
    platformCases: () => ["darwin", "linux"],
    native: /** @type {const} */ ("/real/project/node_modules/@esbuild/native/bin/esbuild"),
    dependencyExecutablesEsbuild: "/project/node_modules-other/bin/esbuild",
    dependencyExecutables4: "/elsewhere/node_modules/bin/esbuild",
    dependencyExecutablesSecond: () => ["/project/node_modules", "/real/project/node_modules"],
    dependencyExecutables5: () => [],
    expectedDependencyExecutables: () => []
  },

  distributionVersionPolicy: {
    candidateCases: () => ["0.1.1", "0.1.1-rc.4", "0.1.1-rc.4.1", "0.1.1-rc.5", "0.1.1-rc.5.1"],
    candidateCases2: () => ["0.1.1-rc.0", "0.1.1-rc.04", "0.1.1-rc.4.0", "0.1.1-rc.4.01", "0.1.1-rc.4.1.1", "00.1.1", "0.1.1-rc.4+patch.1"]
  }
};
