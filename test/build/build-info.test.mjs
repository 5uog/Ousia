/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, copyFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { execFileSync } from "node:child_process";
import { pathToFileURL } from "node:url";
import { requirePath } from "../../tooling/shared/repository/filesystem/paths.mjs";
import { buildMetadata } from "../../tooling/automation/build/desktop/build-info.mjs";
import { distribution } from "../../tooling/automation/build/distribution/distribution.mjs";
import { buildInfoCases as testData, createBuildInfoFixture } from "./fixtures/build-info.fixture.mjs";

const { root, load, build, executable, digest, diagnostics } = createBuildInfoFixture();
const { parseBuildMetadata, buildInfoRows } = load("src/config/app/build-info.js");
const { translate } = load("src/config/shared/messages/catalog.js");
const { WORKER_VERSION } = load("src/constants/worker.js");
const { CONTRACT_VERSION } = load("src/constants/ipc.js");
const { createRuntime } = load("src/runtime/entry.js");
const { fixtureVersion, observedAt } = testData.setup;

const versions = testData.setup.versions();

for (const packaged of testData.setup.packagedCases()) {
  test(messages.logText(packaged ? testData.setup.packagedMessage : testData.setup.developmentMessage), async () => {
    const samples = testData.setup;
    const runtime = createRuntime(executable);
    const service = diagnostics(packaged, JSON.stringify(build), runtime.identity, versions);
    const info = await service.read();

    assert.deepEqual(parseBuildMetadata(info), build);
    assert.equal(info.version, fixtureVersion);
    assert.equal(info.packaged, packaged);
    assert.equal(info.workerSha256, digest);
    assert.equal(info.workerProtocol, WORKER_VERSION);
    assert.equal(info.ipcVersion, String(CONTRACT_VERSION));
    assert.equal(info.electron, versions.electron);
    assert.equal(info.node, versions.node);
    assert.equal(info.chromium, versions.chrome);
    assert.equal(info.v8, versions.v8);
    assert.equal(info.sqlite, versions.sqlite);
    assert.equal(Object.hasOwn(info, samples.removedBuildNumberKey), false);
    assert.equal(Object.hasOwn(info, samples.removedModelKey), false);

    for (const language of samples.languageCases()) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.equal(rows.length, samples.completeRowCount);
      assert.equal(rows.find(({ key }) => key === "sourceDirty")?.value, translate(language, samples.cleanSourceLabel()));

      assert.equal(await service.copy(language), true);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join(samples.clipboardLineSeparator));
    }

    await runtime.close();
  });
}

for (const metadata of [undefined, testData.setup.malformedMetadata, JSON.stringify(testData.setup.invalidMetadata())]) {
  test(messages.logText(metadata === undefined ? testData.setup.missingMetadataMessage : metadata === testData.setup.malformedMetadata ? testData.setup.malformedMetadataMessage : testData.setup.invalidMetadataMessage), async () => {
    const samples = testData.setup;
    const runtime = createRuntime(join(root, samples.missingWorkerFilename));
    const service = diagnostics(samples.unpackaged, metadata, runtime.identity, { node: versions.node, chrome: samples.blankChromiumVersion });
    const info = await service.read();

    assert.equal(info.gitCommit, null);
    assert.equal(info.sourceDirty, null);
    assert.equal(info.compiledAt, null);
    assert.equal(info.workerSha256, null);

    for (const language of samples.languageCases()) {
      const rows = buildInfoRows(info, (message) => translate(language, message));
      assert.deepEqual(rows.map(({ key }) => key), samples.availableRowKeys());
      assert.equal(rows.at(samples.lastRowIndex)?.value, translate(language, samples.cleanSourceLabel()));

      await service.copy(language);
      assert.equal(service.clipboard(), rows.map(({ label, value }) => `${label}: ${value}`).join(samples.clipboardLineSeparator));
      assert.ok(!service.clipboard().includes(translate(language, samples.unavailableValueLabel())));
    }

    await runtime.close();
  });
}

test(messages.logText("test.build-info.ci-number"), () => {
  const samples = testData.buildInfoCiNumber;
  const prior = process.env.BUILD_NUMBER;
  try {
    process.env.BUILD_NUMBER = samples.ciBuildNumber;
    const metadata = buildMetadata();

    assert.deepEqual(Object.keys(metadata).sort(), samples.metadataKeys());
    assert.equal(new Date(metadata.compiledAt).toISOString(), metadata.compiledAt);

    assert.equal(Object.hasOwn(distribution(samples.windowsPlatform, samples.x64Architecture).configuration, samples.removedBuildNumberKey), false);
    assert.equal(parseBuildMetadata({ ...build, sourceDirty: samples.dirtySource }).sourceDirty, true);
    assert.deepEqual(parseBuildMetadata({ gitCommit: samples.unknownRevision, sourceDirty: samples.unknownDirtyState, compiledAt: observedAt }), { gitCommit: samples.unknownRevision, sourceDirty: samples.unknownDirtyState, compiledAt: observedAt });
  } finally {
    if (prior === undefined) delete process.env.BUILD_NUMBER;
    else process.env.BUILD_NUMBER = prior;
  }
});

test(messages.logText("test.build-info.archive"), async () => {
  const samples = testData.buildInfoArchive;
  const parent = mkdtempSync(join(root, samples.parentRepositoryScope));
  const project = join(parent, samples.archiveDirectory);
  const git = (args) => execFileSync(samples.gitExecutable, args, {
    cwd: parent,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"]
  });

  git(samples.initializeArguments());
  git(samples.commitArguments());

  const paths = samples.archivedSourcePaths();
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
