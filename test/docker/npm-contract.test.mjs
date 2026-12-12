/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PROJECT_ROOT, MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../tooling/shared/repository/config/paths.mjs";
import { verifyNode, verifyTarReplacement } from "../../tooling/automation/docker/javascript/npm-contract.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { NPM_PROBE_PATH, NPM_PROBE_SOURCE_PATH, NPM_SEMVER_PACKAGE } from "../../tooling/automation/docker/config/provisioning.mjs";
import { readJson } from "../../tooling/shared/repository/metadata/manifest.mjs";
import { createRequire } from "node:module";
import expectedProbe from "../../tooling/automation/docker/fixtures/npm-probe-source.mjs";
import { npmContractCases as testData } from "./fixtures/toolchain/npm-contract.fixture.mjs";

const npmDirectory = join(execFileSync(testData.setup.npmExecutable, testData.setup.globalNpmRootArguments(), { encoding: "utf8" }).trim(), testData.setup.npmDirectory);
const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
const tarDirectory = join(npmDirectory, DEPENDENCY_DIRECTORY, testData.setup.tarPackageDirectory);
const tar = JSON.parse(readFileSync(join(tarDirectory, MANIFEST_PATH), "utf8"));

/** @param {import('node:test').TestContext} context */
function temporary(context) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.temporaryPrefix));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test(messages.logText("test.docker.toolchain"), (context) => {
  const samples = testData.dockerToolchain;
  const root = temporary(context);
  const declaration = samples.declaration;
  writeFileSync(join(root, declaration), process.versions.node);
  writeFileSync(join(root, MANIFEST_PATH), JSON.stringify({
    engines: { node: process.versions.node, npm: npm.version },
    packageManager: `npm@${npm.version}`
  }));

  assert.doesNotThrow(() => verifyNode(root, npmDirectory, tar.version, declaration, tar.name, npm.version));
  assert.throws(() => verifyNode(root, npmDirectory, samples.incompatibleTarVersion, declaration, tar.name, npm.version));
  assert.throws(() => verifyNode(root, npmDirectory, tar.version, declaration, tar.name, samples.incompatibleNpmVersion));
});

test(messages.logText("test.docker.tar_contract"), (context) => {
  const samples = testData.dockerTarContract;
  const root = temporary(context);
  const replacement = join(root, samples.replacementDirectory);
  mkdirSync(replacement);
  const manifest = join(replacement, MANIFEST_PATH);
  const replace = (value) => writeFileSync(manifest, JSON.stringify(value));

  replace(tar);
  assert.doesNotThrow(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));
  replace({ ...tar, exports: samples.missingExports() });
  assert.throws(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));
  replace({ ...tar, dependencies: samples.missingDependencies() });
  assert.throws(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));

  replace(tar);
  const isolatedNpm = join(root, npm.name);
  mkdirSync(isolatedNpm);
  const isolatedManifest = join(isolatedNpm, MANIFEST_PATH);
  const dependencies = { ...npm.dependencies };
  delete dependencies[NPM_SEMVER_PACKAGE];
  writeFileSync(isolatedManifest, JSON.stringify({ ...npm, dependencies }));

  assert.throws(() => verifyTarReplacement(isolatedNpm, tarDirectory, replacement, tar.version, tar.version, tar.name), samples.missingSemverFailure());

  writeFileSync(isolatedManifest, JSON.stringify(npm));
  assert.throws(() => verifyTarReplacement(isolatedNpm, tarDirectory, replacement, tar.version, tar.version, tar.name), samples.missingPackageFailure());
});

test(messages.logText("test.docker.npm_probe"), (context) => {
  const samples = testData.dockerNpmProbe;
  const root = temporary(context);
  const script = join(PROJECT_ROOT, "tooling/automation/docker/scripts/javascript/probe-npm.mjs");
  execFileSync(process.execPath, [script, PROJECT_ROOT, root, npmDirectory], {
    env: { ...process.env, npm_config_cache: join(root, samples.cacheDirectory) },
    stdio: "pipe"
  });
  const { consumerDirectory, fixture } = readJson(NPM_PROBE_PATH);
  const source = readJson(NPM_PROBE_SOURCE_PATH);
  const installed = join(root, consumerDirectory, DEPENDENCY_DIRECTORY, source.name, source.main);
  assert.equal(readFileSync(installed, "utf8"), readFileSync(join(PROJECT_ROOT, fixture), "utf8"));
  assert.equal(createRequire(import.meta.url)(installed).default, expectedProbe);
});
