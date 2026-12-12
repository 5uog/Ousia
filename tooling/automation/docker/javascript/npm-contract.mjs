/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, resolve } from "node:path";
import { machine } from "node:os";
import { NODE_MACHINE, NPM_SEMVER_PACKAGE } from "../config/provisioning.mjs";
import { MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../../shared/repository/config/paths.mjs";

const require = createRequire(import.meta.url);

/** @param {string} directory */
function manifest(directory) {
  return JSON.parse(readFileSync(join(directory, MANIFEST_PATH), "utf8"));
}

/** @param {string} root @param {string} npmDirectory @param {string} expectedTar @param {string} nodeDeclaration @param {string} tarName @param {string} actualNpmVersion */
export function verifyNode(root, npmDirectory, expectedTar, nodeDeclaration, tarName, actualNpmVersion) {
  const nodeVersion = readFileSync(join(root, nodeDeclaration), "utf8").trim();
  const project = manifest(root);
  const npm = manifest(npmDirectory);
  const tar = manifest(join(npmDirectory, DEPENDENCY_DIRECTORY, tarName));
  const architecture = NODE_MACHINE[process.arch];

  assert.ok(architecture);
  assert.equal(machine(), architecture);

  assert.equal(project.engines.node, nodeVersion);
  assert.equal(process.versions.node, nodeVersion);

  assert.equal(project.packageManager, `npm@${project.engines.npm}`);
  assert.equal(npm.version, project.engines.npm);
  assert.equal(actualNpmVersion, npm.version);

  assert.equal(tar.name, tarName);
  assert.equal(tar.version, expectedTar);
}

/** @param {string} npmDirectory @param {string} installed @param {string} replacement @param {string} oldVersion @param {string} newVersion @param {string} tarName */
export function verifyTarReplacement(npmDirectory, installed, replacement, oldVersion, newVersion, tarName) {
  const npm = manifest(npmDirectory);
  const oldPackage = manifest(installed);
  const newPackage = manifest(replacement);

  assert.equal(oldPackage.version, oldVersion);
  assert.equal(newPackage.version, newVersion);
  assert.equal(newPackage.name, tarName);
  assert.equal(oldPackage.name, newPackage.name);

  // Provisioning runs before the project dependencies exist. Use the verified npm distribution's own dependency.
  const semverRange = npm.dependencies?.[NPM_SEMVER_PACKAGE];
  assert.equal(typeof semverRange, "string");

  const semverDirectory = resolve(npmDirectory, DEPENDENCY_DIRECTORY, NPM_SEMVER_PACKAGE);
  const semverPackage = manifest(semverDirectory);
  assert.equal(semverPackage.name, NPM_SEMVER_PACKAGE);

  const semver = require(semverDirectory);
  assert.ok(semver.satisfies(semverPackage.version, semverRange));
  assert.ok(semver.satisfies(newVersion, npm.dependencies[tarName]));
  assert.ok(semver.satisfies(process.versions.node, newPackage.engines.node));

  for (const key of ["dependencies", "optionalDependencies", "peerDependencies", "engines", "exports", "license"]) assert.deepEqual(newPackage[key], oldPackage[key], key);
}
