/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const buildInfoCases = {
  setup: {
    temporaryScope: "ousia-build-info-",
    compileSources: () => ["config", "constants", "runtime"],
    compiledDirectory: "compiled",
    fixtureVersion: /** @type {const} */ ("9.8.7-rc.6"),
    observedAt: /** @type {const} */ ("2026-12-04T12:34:56.789Z"),
    revision: /** @type {const} */ ("0123456789abcdef0123456789abcdef01234567"),
    sourceDirty: false,
    workerFilename: "worker-fixture",
    workerContent: "worker fixture",
    metadataScope: "metadata-",
    initialClipboardText: "",
    platform: "win32",
    arch: "x64",
    getSystemVersion: "10.0.26100",
    moduleParameters: () => ["exports", "require", "__dirname", "process"],
    versions: () => ({ electron: "44.9.1", node: "24.18.0", chrome: "150.0.0.0", v8: "15.0.0", sqlite: "3.51.0" }),
    packagedCases: () => [false, true],
    packagedMessage: "test.build-info.packaged",
    developmentMessage: "test.build-info.development",
    removedBuildNumberKey: "number",
    removedModelKey: "model",
    languageCases: () => ["ja", "en"],
    completeRowCount: /** @type {const} */ (15),
    cleanSourceLabel: () => ({ id: "ui.debug.no" }),
    clipboardLineSeparator: "\n",
    malformedMetadata: readFileSync(new URL("../data/truncated-object.json.invalid", import.meta.url), "utf8").trimEnd(),
    invalidMetadata: () => ({ gitCommit: "invalid", sourceDirty: true, compiledAt: "invalid", number: "123", model: "fixture" }),
    missingMetadataMessage: "test.build-info.missing",
    malformedMetadataMessage: "test.build-info.malformed",
    invalidMetadataMessage: "test.build-info.invalid",
    missingWorkerFilename: "absent-worker",
    unpackaged: false,
    blankChromiumVersion: " ",
    availableRowKeys: () => ["version", "os", "architecture", "node", "workerProtocol", "ipcVersion", "packaged"],
    lastRowIndex: -1,
    unavailableValueLabel: () => ({ id: "ui.debug.unavailable" })
  },

  buildInfoCiNumber: {
    ciBuildNumber: "123",
    metadataKeys: () => ["compiledAt", "gitCommit", "sourceDirty"],
    windowsPlatform: /** @type {const} */ ("win32"),
    x64Architecture: /** @type {const} */ ("x64"),
    removedBuildNumberKey: "buildNumber",
    dirtySource: true,
    unknownRevision: null,
    unknownDirtyState: null
  },

  buildInfoArchive: {
    parentRepositoryScope: "parent-repository-",
    archiveDirectory: "archive",
    gitExecutable: "git",
    initializeArguments: () => ["init", "--quiet"],
    commitArguments: () => ["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgsign=false", "commit", "--allow-empty", "--quiet", "-m", "fixture"],
    archivedSourcePaths: () => ["tooling/build/src/desktop/build-info.mjs", "tooling/repository/config/paths.mjs", "tooling/repository/config/git.mjs"]
  }
};
