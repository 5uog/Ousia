/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../../messages/src/catalog.cjs";
import { test } from "node:test";
import { join } from "node:path";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { dependencyExecutables, hasActiveApplication, hasActivePosixApplication } from "../../../build/src/processes/selection.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { PRODUCT_NAME, PRODUCT_VERSION_PATTERN } from "../../../repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { distributionCases as testData } from "../fixtures/distribution/distribution.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);

test(messages.logText("test.distribution.windows"), () => {
  const samples = testData.distributionWindows;
  const target = distribution(samples.distribution, samples.distributionSecond);
  assert.deepEqual(target.args, samples.expectedArgs());
  assert.deepEqual(target.installers, [join(samples.join, `${PRODUCT_NAME}-${version}-Windows-x64.exe`), join(samples.join, `${PRODUCT_NAME}-${version}-Windows-x64.msi`)]);
  assert.equal(target.configuration.win.artifactName, `${PRODUCT_NAME}-\${version}-Windows-x64.\${ext}`);
  assert.equal(target.resources, join(samples.join, samples.joinSecond, samples.joinThird));
  assert.equal(target.rustTarget, samples.expectedRustTarget);

  const notes = `docs/releases/v${version}.md`;
  assert.ok(target.configuration.fileOptions.files.includes(notes));
  assert.ok(!target.configuration.fileOptions.files.includes(samples.includes));
});

test(messages.logText("test.distribution.macos"), () => {
  const samples = testData.distributionMacos;
  for (const [arch, rustTarget, directory] of samples.archRustTargetDirectoryCases()) {
    const target = distribution(samples.distribution, /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.args, [samples.expectedArgs, `--${arch}`, samples.expectedArgsPublish, samples.expectedArgsNever]);
    assert.deepEqual(target.installers, [join(samples.join, `${PRODUCT_NAME}-${version}-macOS-${arch}.pkg`)]);
    assert.deepEqual(target.configuration.mac.target, [
      {
        target: samples.target,
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.mac.artifactName, `${PRODUCT_NAME}-\${version}-macOS-${arch}.\${ext}`);
    assert.equal(target.resources, join(samples.join, directory, `${PRODUCT_NAME}.app`, samples.joinFourth, samples.joinFifth));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.linux"), () => {
  const samples = testData.distributionLinux;
  for (const [arch, rustTarget, directory] of samples.archRustTargetDirectoryCases()) {
    const target = distribution(samples.distribution, /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.installers, [join(samples.join, `${PRODUCT_NAME}-${version}-Linux-${arch}.AppImage`)]);
    assert.deepEqual(target.configuration.linux.target, [
      {
        target: samples.target,
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.linux.artifactName, `${PRODUCT_NAME}-\${version}-Linux-${arch}.\${ext}`);
    assert.equal(target.resources, join(samples.join, directory, samples.joinThird));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.unsupported"), () => {
  const samples = testData.distributionUnsupported;
  assert.throws(() => distribution(samples.distribution, samples.distributionSecond));
  assert.throws(() => distribution(samples.distributionFreebsd, samples.distributionSecondX64));
});

test(messages.logText("test.distribution.process-inventory"), () => {
  const samples = testData.distributionProcessInventory;
  const windows = samples.windows;
  assert.equal(hasActiveApplication([
    { Name: samples.name, ExecutablePath: windows.toUpperCase() }
  ], PRODUCT_NAME, [windows]), true);
  assert.equal(hasActiveApplication(samples.hasActiveApplication(), PRODUCT_NAME, [windows]), false);

  const mac = samples.mac;
  assert.equal(hasActivePosixApplication([mac], [mac], samples.hasActivePosixApplicationThird), true);
  assert.equal(hasActivePosixApplication([`/Applications/${PRODUCT_NAME}.app/Contents/MacOS/${PRODUCT_NAME}`], [mac], samples.hasActivePosixApplicationThird), true);
  assert.equal(hasActivePosixApplication(samples.hasActivePosixApplication(), [mac], samples.hasActivePosixApplicationThird), false);
  assert.equal(hasActivePosixApplication(samples.hasActivePosixApplication2(), samples.hasActivePosixApplicationSecond(), samples.hasActivePosixApplicationThirdLinux), true);
  assert.equal(hasActivePosixApplication(samples.hasActivePosixApplication3(), samples.hasActivePosixApplicationSecond(), samples.hasActivePosixApplicationThirdLinux), false);
});

test(messages.logText("test.distribution.dependency-tree"), () => {
  const samples = testData.distributionDependencyTree;
  const root = samples.root;
  const executable = `${root}\\@esbuild\\win32-x64\\esbuild.exe`;
  assert.deepEqual(dependencyExecutables([executable, executable, samples.dependencyExecutables, samples.dependencyExecutables2, samples.dependencyExecutables3], [root], samples.dependencyExecutablesThird), [executable]);
  assert.deepEqual(dependencyExecutables([executable.toUpperCase()], [root], samples.dependencyExecutablesThird), [executable.toUpperCase()]);

  for (const platform of samples.platformCases()) {
    const native = samples.native;
    assert.deepEqual(dependencyExecutables([native, samples.dependencyExecutablesEsbuild, samples.dependencyExecutables4], samples.dependencyExecutablesSecond(), platform), [native]);
  }

  assert.deepEqual(dependencyExecutables(samples.dependencyExecutables5(), [root], samples.dependencyExecutablesThird), samples.expectedDependencyExecutables());
});

test(messages.logText("test.distribution.version-policy"), () => {
  const samples = testData.distributionVersionPolicy;
  for (const candidate of samples.candidateCases()) assert.match(candidate, PRODUCT_VERSION_PATTERN);

  for (const candidate of samples.candidateCases2()) assert.doesNotMatch(candidate, PRODUCT_VERSION_PATTERN);
});
