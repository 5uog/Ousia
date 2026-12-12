/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { test } from "node:test";
import { join } from "node:path";
import { distribution } from "../../tooling/automation/build/distribution/distribution.mjs";
import { dependencyExecutables, hasActiveApplication, hasActivePosixApplication } from "../../tooling/automation/build/processes/selection.mjs";
import { readJson } from "../../tooling/shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME, PRODUCT_VERSION_PATTERN } from "../../tooling/shared/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../tooling/shared/repository/config/paths.mjs";
import { distributionCases as testData } from "./fixtures/distribution.fixture.mjs";

const { version } = readJson(MANIFEST_PATH);

test(messages.logText("test.distribution.windows"), () => {
  const samples = testData.distributionWindows;
  const target = distribution(samples.platform, samples.architecture);
  assert.deepEqual(target.args, samples.expectedArgs());
  assert.deepEqual(target.installers, [join(samples.artifactDirectory, `${PRODUCT_NAME}-${version}-Windows-x64.exe`), join(samples.artifactDirectory, `${PRODUCT_NAME}-${version}-Windows-x64.msi`)]);
  assert.equal(target.configuration.win.artifactName, `${PRODUCT_NAME}-\${version}-Windows-x64.\${ext}`);
  assert.equal(target.resources, join(samples.artifactDirectory, samples.unpackedDirectory, samples.resourceDirectory));
  assert.equal(target.rustTarget, samples.expectedRustTarget);

  const notes = `docs/releases/v${version}.md`;
  assert.ok(target.configuration.fileOptions.files.includes(notes));
  assert.ok(!target.configuration.fileOptions.files.includes(samples.excludedChangelog));
});

test(messages.logText("test.distribution.macos"), () => {
  const samples = testData.distributionMacos;
  for (const [arch, rustTarget, directory] of samples.archRustTargetDirectoryCases()) {
    const target = distribution(samples.platform, /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.args, [samples.platformArgument, `--${arch}`, samples.publicationArgument, samples.publicationDisabled]);
    assert.deepEqual(target.installers, [join(samples.artifactDirectory, `${PRODUCT_NAME}-${version}-macOS-${arch}.pkg`)]);
    assert.deepEqual(target.configuration.mac.target, [
      {
        target: samples.installerTarget,
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.mac.artifactName, `${PRODUCT_NAME}-\${version}-macOS-${arch}.\${ext}`);
    assert.equal(target.resources, join(samples.artifactDirectory, directory, `${PRODUCT_NAME}.app`, samples.bundleContentsDirectory, samples.bundleResourceDirectory));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.linux"), () => {
  const samples = testData.distributionLinux;
  for (const [arch, rustTarget, directory] of samples.archRustTargetDirectoryCases()) {
    const target = distribution(samples.platform, /** @type {NodeJS.Architecture} */ (arch));
    assert.deepEqual(target.installers, [join(samples.artifactDirectory, `${PRODUCT_NAME}-${version}-Linux-${arch}.AppImage`)]);
    assert.deepEqual(target.configuration.linux.target, [
      {
        target: samples.installerTarget,
        arch: [arch]
      }
    ]);
    assert.equal(target.configuration.linux.artifactName, `${PRODUCT_NAME}-\${version}-Linux-${arch}.\${ext}`);
    assert.equal(target.resources, join(samples.artifactDirectory, directory, samples.resourceDirectory));
    assert.equal(target.rustTarget, rustTarget);
  }
});

test(messages.logText("test.distribution.unsupported"), () => {
  const samples = testData.distributionUnsupported;
  assert.throws(() => distribution(samples.windowsPlatform, samples.unsupportedWindowsArchitecture));
  assert.throws(() => distribution(samples.unsupportedPlatform, samples.supportedArchitecture));
});

test(messages.logText("test.distribution.process-inventory"), () => {
  const samples = testData.distributionProcessInventory;
  const windows = samples.windowsElectronPath;
  assert.equal(hasActiveApplication([
    { Name: samples.windowsProcessName, ExecutablePath: windows.toUpperCase() }
  ], PRODUCT_NAME, [windows]), true);
  assert.equal(hasActiveApplication(samples.foreignWindowsProcesses(), PRODUCT_NAME, [windows]), false);

  const mac = samples.macElectronPath;
  assert.equal(hasActivePosixApplication([mac], [mac], samples.macPlatform), true);
  assert.equal(hasActivePosixApplication([`/Applications/${PRODUCT_NAME}.app/Contents/MacOS/${PRODUCT_NAME}`], [mac], samples.macPlatform), true);
  assert.equal(hasActivePosixApplication(samples.foreignMacProcesses(), [mac], samples.macPlatform), false);
  assert.equal(hasActivePosixApplication(samples.matchingLinuxProcesses(), samples.linuxExecutablePaths(), samples.linuxPlatform), true);
  assert.equal(hasActivePosixApplication(samples.foreignLinuxProcesses(), samples.linuxExecutablePaths(), samples.linuxPlatform), false);
});

test(messages.logText("test.distribution.dependency-tree"), () => {
  const samples = testData.distributionDependencyTree;
  const root = samples.windowsDependencyRoot;
  const executable = `${root}\\@esbuild\\win32-x64\\esbuild.exe`;
  assert.deepEqual(dependencyExecutables([executable, executable, samples.foreignWindowsDependency, samples.windowsSiblingDependency, samples.differentDriveDependency], [root], samples.windowsPlatform), [executable]);
  assert.deepEqual(dependencyExecutables([executable.toUpperCase()], [root], samples.windowsPlatform), [executable.toUpperCase()]);

  for (const platform of samples.platformCases()) {
    const native = samples.resolvedNativeDependency;
    assert.deepEqual(dependencyExecutables([native, samples.posixSiblingDependency, samples.foreignPosixDependency], samples.posixDependencyRoots(), platform), [native]);
  }

  assert.deepEqual(dependencyExecutables(samples.emptyProcessInventory(), [root], samples.windowsPlatform), samples.emptySelection());
});

test(messages.logText("test.distribution.version-policy"), () => {
  const samples = testData.distributionVersionPolicy;
  for (const candidate of samples.validReleaseVersions()) assert.match(candidate, PRODUCT_VERSION_PATTERN);

  for (const candidate of samples.invalidReleaseVersions()) assert.doesNotMatch(candidate, PRODUCT_VERSION_PATTERN);
});
