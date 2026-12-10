/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash } from "node:crypto";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";
import { readPackageManifest } from "./npm-contract.mjs";
import { NPM_SEMVER_PACKAGE, NPM_TAR_STAGING_PREFIX } from "../../config/provisioning.mjs";
import { GIT } from "../../../repository/config/git.mjs";
import { DEPENDENCY_DIRECTORY } from "../../../repository/config/paths.mjs";

/** @typedef {{ path: string, blob: string, migratedBlob: string }} SourceMigration */
/** @typedef {{ path: string, name: string, version: string, tar: string }} Consumer */
/** @typedef {{ consumers: Consumer[], files: SourceMigration[], patches: string[] }} TarMigration */

const require = createRequire(import.meta.url);

/** @param {string} text */
export function sourceBlob(text) {
  const bytes = Buffer.from(text);

  return createHash(GIT.blobHash).update(`blob ${bytes.length}\0`).update(bytes).digest("hex");
}

/** @param {string} npmDirectory @param {TarMigration} migration @param {string} patchDirectory */
function preparePatches(npmDirectory, migration, patchDirectory) {
  const staging = mkdtempSync(join(tmpdir(), NPM_TAR_STAGING_PREFIX));
  const options = { cwd: staging, encoding: /** @type {const} */ ("utf8") };

  try {
    for (const entry of migration.files) {
      const original = readFileSync(join(npmDirectory, entry.path), "utf8");
      assert.equal(sourceBlob(original), entry.blob, entry.path);
      const file = join(staging, entry.path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, original);
    }

    const patches = migration.patches.map((name) => resolve(patchDirectory, name));
    const inventory = execFileSync(GIT.command, [...GIT.patchApply, ...GIT.patchInventory, ...patches], options);
    const paths = inventory.split("\0").filter(Boolean).map((record) => record.split("\t")[2]);
    assert.deepEqual(paths.sort(), migration.files.map(({ path }) => path).sort());
    execFileSync(GIT.command, [...GIT.patchApply, ...GIT.patchCheck, ...patches], options);
    execFileSync(GIT.command, [...GIT.patchApply, ...patches], options);

    return migration.files.map((entry) => {
      const content = readFileSync(join(staging, entry.path), "utf8");
      assert.equal(sourceBlob(content), entry.migratedBlob, entry.path);
      return { file: join(npmDirectory, entry.path), content };
    });
  } finally {
    rmSync(staging, { recursive: true, force: true });
  }
}

/** @param {string} npmDirectory @param {string} installed @param {string} replacement @param {string} oldVersion @param {string} newVersion @param {string} tarName @param {TarMigration} migration @param {string} patchDirectory */
export function migrateTarConsumers(npmDirectory, installed, replacement, oldVersion, newVersion, tarName, migration, patchDirectory) {
  const npm = readPackageManifest(npmDirectory);
  const previous = readPackageManifest(installed);
  const next = readPackageManifest(replacement);

  assert.equal(previous.name, tarName);
  assert.equal(previous.version, oldVersion);
  assert.equal(next.name, tarName);
  assert.equal(next.version, newVersion);
  assert.equal(next.license, previous.license);
  for (const key of ["dependencies", "optionalDependencies", "peerDependencies"]) assert.equal(Object.keys(next[key] ?? {}).length, 0);

  const semverRange = npm.dependencies?.[NPM_SEMVER_PACKAGE];
  assert.equal(typeof semverRange, "string");
  const semverDirectory = resolve(npmDirectory, DEPENDENCY_DIRECTORY, NPM_SEMVER_PACKAGE);
  const semverPackage = readPackageManifest(semverDirectory);
  assert.equal(semverPackage.name, NPM_SEMVER_PACKAGE);
  const semver = require(semverDirectory);
  assert.ok(semver.satisfies(semverPackage.version, semverRange));
  assert.ok(semver.satisfies(process.versions.node, next.engines.node));
  assert.equal(semver.major(newVersion), semver.major(oldVersion) + 1);

  const migratedFiles = preparePatches(npmDirectory, migration, patchDirectory);

  for (const consumer of migration.consumers) {
    const file = join(npmDirectory, consumer.path);
    const content = JSON.parse(readFileSync(file, "utf8"));
    assert.equal(content.name, consumer.name);
    assert.equal(content.version, consumer.version);
    assert.equal(content.dependencies[tarName], consumer.tar);
    assert.ok(semver.satisfies(oldVersion, consumer.tar));
    content.dependencies[tarName] = newVersion;
    migratedFiles.push({ file, content: `${JSON.stringify(content, null, 2)}\n` });
  }

  // Commit only the source and manifest contents validated in the isolated staging directory.
  for (const { file, content } of migratedFiles) writeFileSync(file, content);
}
