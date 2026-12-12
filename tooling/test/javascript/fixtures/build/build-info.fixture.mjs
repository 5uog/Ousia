/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const buildInfoCases = {
  setup: {
    joinSecond: "ousia-build-info-",
    compileSources: () => ["config", "constants", "runtime"],
    joinSecondCompiled: "compiled",
    fixtureVersion: /** @type {const} */ ("9.8.7-rc.6"),
    observedAt: /** @type {const} */ ("2026-12-04T12:34:56.789Z"),
    revision: /** @type {const} */ ("0123456789abcdef0123456789abcdef01234567"),
    sourceDirty: false,
    joinSecondWorkerFixture: "worker-fixture",
    from: "worker fixture",
    joinSecondMetadata: "metadata-",
    copied: "",
    platform: "win32",
    arch: "x64",
    getSystemVersion: "10.0.26100",
    compileFunctionSecond: () => ["exports", "require", "__dirname", "process"],
    versions: () => ({ electron: "44.9.1", node: "24.18.0", chrome: "150.0.0.0", v8: "15.0.0", sqlite: "3.51.0" }),
    packagedCases: () => [false, true],
    logText: "test.build-info.packaged",
    logTextTestBuildInfoDevelopment: "test.build-info.development",
    hasOwnSecond: "number",
    hasOwnSecondModel: "model",
    languageCases: () => ["ja", "en"],
    expectedLength: /** @type {const} */ (15),
    translateSecond: () => ({ id: "ui.debug.no" }),
    join: "\n",
    sample: "{",
    stringify: () => ({ gitCommit: "invalid", sourceDirty: true, compiledAt: "invalid", number: "123", model: "fixture" }),
    logTextTestBuildInfoMissing: "test.build-info.missing",
    logTextTestBuildInfoMalformed: "test.build-info.malformed",
    logTextTestBuildInfoInvalid: "test.build-info.invalid",
    joinSecondAbsentWorker: "absent-worker",
    diagnostics: false,
    chrome: " ",
    expectedMap: () => ["version", "os", "architecture", "node", "workerProtocol", "ipcVersion", "packaged"],
    at: -1,
    translateSecondId: () => ({ id: "ui.debug.unavailable" })
  },

  buildInfoCiNumber: {
    bUILDNUMBER: "123",
    expectedSort: () => ["compiledAt", "gitCommit", "sourceDirty"],
    distribution: /** @type {const} */ ("win32"),
    distributionSecond: /** @type {const} */ ("x64"),
    hasOwnSecond: "buildNumber",
    sourceDirty: true,
    gitCommit: null,
    sourceDirtyNull: null
  },

  buildInfoArchive: {
    joinSecond: "parent-repository-",
    joinSecondArchive: "archive",
    execFileSync: "git",
    git: () => ["init", "--quiet"],
    git2: () => ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "commit", "--allow-empty", "--quiet", "-m", "fixture"],
    paths: () => ["tooling/build/src/desktop/build-info.mjs", "tooling/repository/config/paths.mjs", "tooling/repository/config/git.mjs"]
  }
};
