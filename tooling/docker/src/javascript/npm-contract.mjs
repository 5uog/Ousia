/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { machine } from "node:os";
import { NODE_MACHINE } from "../../config/provisioning.mjs";
import { MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../../repository/config/paths.mjs";

/** @param {string} directory */
export function readPackageManifest(directory) {
  return JSON.parse(readFileSync(join(directory, MANIFEST_PATH), "utf8"));
}

/** @param {string} root @param {string} npmDirectory @param {string} expectedTar @param {string} nodeDeclaration @param {string} tarName @param {string} actualNpmVersion */
export function verifyNode(root, npmDirectory, expectedTar, nodeDeclaration, tarName, actualNpmVersion) {
  const nodeVersion = readFileSync(join(root, nodeDeclaration), "utf8").trim();
  const project = readPackageManifest(root);
  const npm = readPackageManifest(npmDirectory);
  const tar = readPackageManifest(join(npmDirectory, DEPENDENCY_DIRECTORY, tarName));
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
