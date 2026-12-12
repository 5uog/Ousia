/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/src/catalog.cjs";
import { test, after } from "node:test";
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import ts from "typescript";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { buildMetadata } from "../../../build/src/desktop/build-info.mjs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { compileSources } from "../fixtures/compile.fixture.mjs";
import { compilerOptions } from "../fixtures/config/compilation.fixture.mjs";
import { buildInfoCases as testData } from "../fixtures/build/build-info.fixture.mjs";

const root = mkdtempSync(join(tmpdir(), testData.setup.joinSecond));
after(() => rmSync(root, { recursive: true, force: true }));
const compiled = compileSources(testData.setup.compileSources(), join(root, testData.setup.joinSecondCompiled));
const load = createRequire(import.meta.url);

const { APP_FILES } = load(join(compiled, "src/config/app/paths.js"));
const { parseBuildMetadata, buildInfoRows } = load(join(compiled, "src/config/app/build-info.js"));
const { translate } = load(join(compiled, "src/config/shared/messages/catalog.js"));
const { WORKER } = load(join(compiled, "src/config/runtime/contract.js"));
const { CONTRACT_VERSION } = load(join(compiled, "src/config/ipc/channels.js"));
const { createRuntime } = load(join(compiled, "src/runtime/entry.js"));

const source = ts.transpileModule(readFileSync(requirePath("src/app/ipc/services/build-info.ts"), "utf8"), { compilerOptions }).outputText;
const entry = join(compiled, "src/app/ipc/services/build-info.js");
const entryRequire = createRequire(entry);

const fixtureVersion = testData.setup.fixtureVersion;
const observedAt = testData.setup.observedAt;
const revision = testData.setup.revision;
const build = { gitCommit: revision, sourceDirty: testData.setup.sourceDirty, compiledAt: observedAt };

const executable = join(root, testData.setup.joinSecondWorkerFixture);
const bytes = Buffer.from(testData.setup.from);
const digest = createHash("sha256").update(bytes).digest("hex");
writeFileSync(executable, bytes);

function diagnostics(packaged, metadata, identity, versions) {
  const directory = mkdtempSync(join(root, testData.setup.joinSecondMetadata));
  if (metadata !== undefined) writeFileSync(join(directory, APP_FILES.buildInfo), metadata);

  let copied = testData.setup.copied;
  const app = {
    isPackaged: packaged,
    getVersion: () => fixtureVersion
  };

  function writeText(value) {
    copied = value;
  }

  const clipboard = { writeText };
  const runtimeProcess = {
    platform: testData.setup.platform,
    arch: testData.setup.arch,
    getSystemVersion: () => testData.setup.getSystemVersion,
    versions
  };

  const exports = {};
  const require = (name) => name === "electron" ? { app, clipboard } : entryRequire(name);
  compileFunction(source, testData.setup.compileFunctionSecond())(exports, require, directory, runtimeProcess);

  const service = /** @type {{ createBuildInfo: (identity: () => string) => { read: () => Promise<import("../../../../src/config/app/build-info.js").BuildInfo>, copy: (language: string) => Promise<boolean> } }} */ (exports).createBuildInfo(identity);
  return {
    ...service,
    clipboard: () => copied
  };
}

const versions = testData.setup.versions();

for (const packaged of testData.setup.packagedCases()) {
  test(messages.logText(packaged ? testData.setup.logText : testData.setup.logTextTestBuildInfoDevelopment), async () => {
    const samples = testData.setup;
    const runtime = createRuntime(executable);
    const service = diagnostics(packaged, JSON.stringify(build), runtime.identity, versions);
    const info = await service.read();

    assert.deepEqual(parseBuildMetadata(info), build);
    assert.equal(info.version, fixtureVersion);
    assert.equal(info.packaged, packaged);
    assert.equal(info.workerSha256, digest);
    assert.equal(info.workerProtocol, WORKER.protocolVersion);
    assert.equal(info.ipcVersion, String(CONTRACT_VERSION));
    assert.equal(info.electron, versions.electron);
    assert.equal(info.node, versions.node);
    assert.equal(info.chromium, versions.chrome);
    assert.equal(info.v8, versions.v8);
    assert.equal(info.sqlite, versions.sqlite);
    assert.equal(Object.hasOwn(info, samples.hasOwnSecond), false);
    assert.equal(Object.hasOwn(info, samples.hasOwnSecondModel), false);

    for (const language of samples.languageCases()) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.equal(rows.length, samples.expectedLength);
      assert.equal(rows.find(({ key }) => key === "sourceDirty")?.value, translate(language, samples.translateSecond()));

      assert.equal(await service.copy(language), true);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join(samples.join));
    }

    await runtime.close();
  });
}

for (const metadata of [undefined, testData.setup.sample, JSON.stringify(testData.setup.stringify())]) {
  test(messages.logText(metadata === undefined ? testData.setup.logTextTestBuildInfoMissing : metadata === "{" ? testData.setup.logTextTestBuildInfoMalformed : testData.setup.logTextTestBuildInfoInvalid), async () => {
    const samples = testData.setup;
    const runtime = createRuntime(join(root, samples.joinSecondAbsentWorker));
    const service = diagnostics(samples.diagnostics, metadata, runtime.identity, { node: versions.node, chrome: samples.chrome });
    const info = await service.read();

    assert.equal(info.gitCommit, null);
    assert.equal(info.sourceDirty, null);
    assert.equal(info.compiledAt, null);
    assert.equal(info.workerSha256, null);

    for (const language of samples.languageCases()) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.deepEqual(rows.map(({ key }) => key), samples.expectedMap());
      assert.equal(rows.at(samples.at)?.value, translate(language, samples.translateSecond()));

      await service.copy(language);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join(samples.join));
      assert.ok(!service.clipboard().includes(translate(language, samples.translateSecondId())));
    }

    await runtime.close();
  });
}

test(messages.logText("test.build-info.ci-number"), () => {
  const samples = testData.buildInfoCiNumber;
  const prior = process.env.BUILD_NUMBER;
  try {
    process.env.BUILD_NUMBER = samples.bUILDNUMBER;
    const metadata = buildMetadata();

    assert.deepEqual(Object.keys(metadata).sort(), samples.expectedSort());
    assert.equal(new Date(metadata.compiledAt).toISOString(), metadata.compiledAt);

    assert.equal(Object.hasOwn(distribution(samples.distribution, samples.distributionSecond).configuration, samples.hasOwnSecond), false);
    assert.equal(parseBuildMetadata({ ...build, sourceDirty: samples.sourceDirty }).sourceDirty, true);
    assert.deepEqual(parseBuildMetadata({ gitCommit: samples.gitCommit, sourceDirty: samples.sourceDirtyNull, compiledAt: observedAt }), { gitCommit: samples.gitCommit, sourceDirty: samples.sourceDirtyNull, compiledAt: observedAt });
  } finally {
    if (prior === undefined) delete process.env.BUILD_NUMBER;
    else process.env.BUILD_NUMBER = prior;
  }
});

test(messages.logText("test.build-info.archive"), async () => {
  const samples = testData.buildInfoArchive;
  const parent = mkdtempSync(join(root, samples.joinSecond));
  const project = join(parent, samples.joinSecondArchive);
  const git = (args) => execFileSync(samples.execFileSync, args, {
    cwd: parent,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });

  git(samples.git());
  git(samples.git2());

  const paths = samples.paths();
  for (const relative of paths) {
    const destination = join(project, relative);
    mkdirSync(dirname(destination), { recursive: true });
    copyFileSync(requirePath(relative), destination);
  }

  const { buildMetadata: archivedBuildMetadata } = await import(pathToFileURL(join(project, paths[0])).href);
  const metadata = archivedBuildMetadata();

  assert.equal(metadata.gitCommit, null);
  assert.equal(metadata.sourceDirty, null);
  assert.equal(new Date(metadata.compiledAt).toISOString(), metadata.compiledAt);
});
