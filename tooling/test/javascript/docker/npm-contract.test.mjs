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
import { PROJECT_ROOT, MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { verifyNode, verifyTarReplacement } from "../../../docker/src/provisioning/npm-contract.mjs";
import expectedProbe from "../fixtures/npm-tar-probe.fixture.cjs";

const npmDirectory = join(execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim(), "npm");
const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
const tarDirectory = join(npmDirectory, "node_modules", "tar");
const tar = JSON.parse(readFileSync(join(tarDirectory, MANIFEST_PATH), "utf8"));

/** @param {import('node:test').TestContext} context */
function temporary(context) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-npm-contract-"));
  context.after(() => rmSync(directory, { recursive: true, force: true }));
  return directory;
}

test("verify installed Node, npm and tar and reject version drift", (context) => {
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

test("verify a compatible tar package and reject changes to its contract", (context) => {
  const root = temporary(context);
  const replacement = join(root, "replacement");
  mkdirSync(replacement);
  const manifest = join(replacement, MANIFEST_PATH);
  const replace = (value) => writeFileSync(manifest, JSON.stringify(value));

  replace(tar);
  assert.doesNotThrow(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));
  replace({
    ...tar,
    exports: {}
  });
  assert.throws(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));
  replace({
    ...tar,
    dependencies: {}
  });
  assert.throws(() => verifyTarReplacement(npmDirectory, tarDirectory, replacement, tar.version, tar.version, tar.name));
});

test("exercise package creation and locked installation with the real npm CLI", (context) => {
  const root = temporary(context);
  const script = join(PROJECT_ROOT, "tooling/docker/scripts/javascript/probe-npm.mjs");
  execFileSync(process.execPath, [script, PROJECT_ROOT, root, npmDirectory], {
    env: { ...process.env, npm_config_cache: join(root, "cache") },
    stdio: "pipe"
  });
  const installed = join(root, "consumer", "node_modules", "ousia-npm-probe", "index.cjs");
  assert.equal(readFileSync(installed, "utf8"), readFileSync(join(PROJECT_ROOT, "tooling/test/javascript/fixtures/npm-tar-probe.fixture.cjs"), "utf8"));
  assert.equal(expectedProbe, 42);
});
