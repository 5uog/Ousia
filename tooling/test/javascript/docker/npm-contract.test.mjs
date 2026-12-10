/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { PROJECT_ROOT, MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../../repository/config/paths.mjs";
import { verifyNode } from "../../../docker/src/javascript/npm-contract.mjs";
import { migrateTarConsumers, sourceBlob } from "../../../docker/src/javascript/npm-tar-migration.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { NPM_PROBE_PATH, NPM_SEMVER_PACKAGE, NPM_TAR_CONTRACT_PATH } from "../../../docker/config/provisioning.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { createRequire } from "node:module";
import expectedProbe from "../fixtures/npm-tar-probe.fixture.mjs";
import { changed as expectedChange } from "../fixtures/npm-tar-probe-change.fixture.mjs";
import { GIT } from "../../../repository/config/git.mjs";

const npmDirectory = join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), "npm");
const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
const tarDirectory = join(npmDirectory, DEPENDENCY_DIRECTORY, "tar");
const tar = JSON.parse(readFileSync(join(tarDirectory, MANIFEST_PATH), "utf8"));

/** @param {import('node:test').TestContext} context */
function temporary(context) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-npm-contract-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test(messages.logText("test.docker.toolchain"), (context) => {
  const root = temporary(context);
  const declaration = ".nvmrc";
  writeFileSync(join(root, declaration), process.versions.node);
  writeFileSync(join(root, MANIFEST_PATH), JSON.stringify({
    engines: { node: process.versions.node, npm: npm.version },
    packageManager: `npm@${npm.version}`
  }));

  assert.doesNotThrow(() => verifyNode(root, npmDirectory, tar.version, declaration, tar.name, npm.version));
  assert.throws(() => verifyNode(root, npmDirectory, "0.0.0", declaration, tar.name, npm.version));
  assert.throws(() => verifyNode(root, npmDirectory, tar.version, declaration, tar.name, "0.0.0"));
});

test(messages.logText("test.docker.tar_contract"), (context) => {
  const root = temporary(context);
  const isolated = join(root, npm.name);
  const installed = join(isolated, DEPENDENCY_DIRECTORY, tar.name);
  const replacement = join(root, "replacement");
  const semverDirectory = join(isolated, DEPENDENCY_DIRECTORY, NPM_SEMVER_PACKAGE);
  const probe = readJson(NPM_PROBE_PATH);
  const consumer = join(isolated, DEPENDENCY_DIRECTORY, probe.consumer.name);
  const relativeSource = `${DEPENDENCY_DIRECTORY}/${probe.consumer.name}/${probe.source.main}`;
  const source = join(isolated, relativeSource);
  const originalFixture = join(PROJECT_ROOT, probe.fixture);
  const migratedFixture = join(PROJECT_ROOT, probe.changedFixture);
  const original = readFileSync(originalFixture, "utf8");
  const migrated = readFileSync(migratedFixture, "utf8");
  const oldVersion = "1.0.0";
  const newVersion = "2.0.0";
  const range = `^${oldVersion}`;

  for (const directory of [installed, replacement, consumer]) mkdirSync(directory, { recursive: true });
  cpSync(join(npmDirectory, DEPENDENCY_DIRECTORY, NPM_SEMVER_PACKAGE), semverDirectory, { recursive: true });
  writeFileSync(join(isolated, MANIFEST_PATH), JSON.stringify({
    ...npm,
    dependencies: { ...npm.dependencies, [tar.name]: range }
  }));
  writeFileSync(join(consumer, MANIFEST_PATH), JSON.stringify({
    ...probe.consumer,
    dependencies: { [tar.name]: range }
  }));
  writeFileSync(join(installed, MANIFEST_PATH), JSON.stringify({ ...tar, version: oldVersion }));
  const replacementManifest = {
    name: tar.name,
    version: newVersion,
    license: tar.license,
    engines: { node: process.versions.node }
  };
  const replace = (value) => writeFileSync(join(replacement, MANIFEST_PATH), JSON.stringify(value));
  replace(replacementManifest);
  copyFileSync(originalFixture, source);

  const git = (args) => execFileSync(GIT.command, args, { cwd: isolated, encoding: "utf8" });
  git(["init", "--quiet"]);
  git(["add", "-f", "--", relativeSource]);
  copyFileSync(migratedFixture, source);
  const patch = git(["diff", "--", relativeSource]);
  copyFileSync(originalFixture, source);
  rmSync(join(isolated, ".git"), { recursive: true, force: true });

  const patchName = readJson(NPM_TAR_CONTRACT_PATH).patches[0];
  const patchPath = join(root, patchName);
  writeFileSync(patchPath, patch);
  const migration = {
    consumers: [
      { path: MANIFEST_PATH, name: npm.name, version: npm.version, tar: range },
      { path: `${DEPENDENCY_DIRECTORY}/${probe.consumer.name}/${MANIFEST_PATH}`, name: probe.consumer.name, version: probe.consumer.version, tar: range }
    ],
    files: [
      { path: relativeSource, blob: sourceBlob(original), migratedBlob: sourceBlob(migrated) }
    ],
    patches: [patchName]
  };
  const migrate = () => migrateTarConsumers(isolated, installed, replacement, oldVersion, newVersion, tar.name, migration, root);
  const readRange = (directory) => JSON.parse(readFileSync(join(directory, MANIFEST_PATH), "utf8")).dependencies[tar.name];
  const unchanged = () => {
    assert.equal(readFileSync(source, "utf8"), original);
    assert.equal(readRange(isolated), range);
    assert.equal(readRange(consumer), range);
  };

  copyFileSync(migratedFixture, source);
  assert.throws(migrate);
  assert.equal(readRange(isolated), range);
  copyFileSync(originalFixture, source);

  migration.consumers[1].version = newVersion;
  assert.throws(migrate);
  unchanged();
  migration.consumers[1].version = probe.consumer.version;

  replace({
    ...replacementManifest,
    dependencies: { [tar.name]: range }
  });
  assert.throws(migrate);
  unchanged();
  replace(replacementManifest);

  const wrongPath = `${relativeSource}.invalid`;
  writeFileSync(patchPath, patch.replaceAll(relativeSource, wrongPath));
  assert.throws(migrate);
  unchanged();
  writeFileSync(patchPath, patch);

  migration.files[0].migratedBlob = sourceBlob(original);
  assert.throws(migrate);
  unchanged();
  migration.files[0].migratedBlob = sourceBlob(migrated);

  migrate();
  assert.equal(readFileSync(source, "utf8"), migrated);
  assert.equal(readRange(isolated), newVersion);
  assert.equal(readRange(consumer), newVersion);
  assert.throws(migrate);
});

test(messages.logText("test.docker.npm_probe"), (context) => {
  const root = temporary(context);
  const script = join(PROJECT_ROOT, "tooling/docker/scripts/javascript/probe-npm.mjs");
  execFileSync(process.execPath, [script, PROJECT_ROOT, root, npmDirectory], {
    env: { ...process.env, npm_config_cache: join(root, "cache") },
    stdio: "pipe"
  });
  const { source, consumerDirectory, fixture, sourceDirectory, changedFixture } = readJson(NPM_PROBE_PATH);
  const installed = join(root, consumerDirectory, DEPENDENCY_DIRECTORY, source.name, source.main);
  assert.equal(readFileSync(installed, "utf8"), readFileSync(join(PROJECT_ROOT, fixture), "utf8"));
  assert.equal(createRequire(import.meta.url)(installed).default, expectedProbe);
  const changed = join(root, sourceDirectory, source.main);
  assert.equal(readFileSync(changed, "utf8"), readFileSync(join(PROJECT_ROOT, changedFixture), "utf8"));
  assert.equal(createRequire(import.meta.url)(changed).changed, expectedChange);
});
