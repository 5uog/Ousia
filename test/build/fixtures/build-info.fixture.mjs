/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdtempSync, readFileSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { createHash } from "node:crypto";
import { after } from "node:test";
import ts from "typescript";
import { requirePath } from "../../../tooling/shared/repository/filesystem/paths.mjs";
import { compileSources } from "../../electron/helpers/compile.mjs";
import { compilerOptions } from "../../electron/config/compilation.mjs";
import { createBuildInfoDependencies } from "../mocks/build-info.mock.mjs";

export const buildInfoCases = {
  setup: {
    temporaryScope: "ousia-build-info-",
    compileSources: () => ["config", "constants", "helpers", "runtime"],
    compiledDirectory: "compiled",
    buildInfoSource: "src/app/ipc/services/build-info.ts",
    buildInfoEntry: "src/app/ipc/services/build-info.js",
    applicationPathsEntry: "src/config/app/paths.js",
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
    malformedMetadata: readFileSync(new URL("../../electron/fixtures/data/truncated-object.json.invalid", import.meta.url), "utf8").trimEnd(),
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
    archivedSourcePaths: () => ["tooling/automation/build/desktop/build-info.mjs", "tooling/shared/repository/config/paths.mjs", "tooling/shared/repository/config/git.mjs"]
  }
};

export function createBuildInfoFixture() {
  const samples = buildInfoCases.setup;
  const root = mkdtempSync(join(tmpdir(), samples.temporaryScope));
  after(() => rmSync(root, { recursive: true, force: true }));

  const compiled = compileSources(samples.compileSources(), join(root, samples.compiledDirectory));
  const require = createRequire(import.meta.url);
  const load = (path) => require(join(compiled, path));
  const { APP_FILES } = load(samples.applicationPathsEntry);
  const source = ts.transpileModule(readFileSync(requirePath(samples.buildInfoSource), "utf8"), { compilerOptions }).outputText;
  const entryRequire = createRequire(join(compiled, samples.buildInfoEntry));
  const build = { gitCommit: samples.revision, sourceDirty: samples.sourceDirty, compiledAt: samples.observedAt };
  const executable = join(root, samples.workerFilename);
  const bytes = Buffer.from(samples.workerContent);
  const digest = createHash("sha256").update(bytes).digest("hex");
  writeFileSync(executable, bytes);

  /** @param {boolean} packaged @param {string | undefined} metadata @param {() => string} identity @param {Record<string, string>} versions */
  function diagnostics(packaged, metadata, identity, versions) {
    const directory = mkdtempSync(join(root, samples.metadataScope));
    if (metadata !== undefined) writeFileSync(join(directory, APP_FILES.buildInfo), metadata);

    const { electron, runtimeProcess, clipboardText } = createBuildInfoDependencies({ packaged, version: samples.fixtureVersion, platform: samples.platform, architecture: samples.arch, systemVersion: samples.getSystemVersion, versions, initialClipboardText: samples.initialClipboardText });
    const exports = {};
    const require = (name) => name === "electron" ? electron : entryRequire(name);
    compileFunction(source, samples.moduleParameters())(exports, require, directory, runtimeProcess);

    const service = /** @type {{ createBuildInfo: (identity: () => string) => { read: () => Promise<import("../../../src/config/app/build-info.js").BuildInfo>, copy: (language: string) => Promise<boolean> } }} */ (exports).createBuildInfo(identity);
    return { ...service, clipboard: clipboardText };
  }

  return { root, load, build, executable, digest, diagnostics };
}
