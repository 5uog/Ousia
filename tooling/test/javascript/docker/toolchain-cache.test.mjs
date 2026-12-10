/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { test } from "node:test";
import { PROJECT_ROOT, TEST_ROOT, MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../../repository/config/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

const dockerDirectory = "tooling/docker";
const configuration = `${dockerDirectory}/config/shell/downloads.env`;
const bootstrap = `${dockerDirectory}/scripts/start-development.sh`;
const verifier = `${dockerDirectory}/scripts/verify-toolchain.sh`;
const fixture = `${TEST_ROOT}/docker/shell/toolchain.fixture.sh`;

/** @param {import('node:test').TestContext} context */
function environment(context) {
  const root = mkdtempSync(join(tmpdir(), "ousia-toolchain-cache-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));

  const repository = join(root, "repository");
  const cache = join(root, "cache");
  const rustup = join(root, "rustup");
  const bin = join(root, "bin");
  const discover = join(root, "discovery");
  const npmCache = join(cache, "npm");
  const home = join(root, "home");
  const deps = join(repository, DEPENDENCY_DIRECTORY);

  for (const directory of [repository, cache, rustup, bin, home, deps]) mkdirSync(directory, { recursive: true });

  const copy = (path) => {
    const destination = join(repository, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  };
  copy(dockerDirectory);
  const admitted = readFileSync(join(PROJECT_ROOT, ".dockerignore"), "utf8").split("\n").filter((rule) => rule.startsWith("!")).map((rule) => rule.slice(1));
  for (const path of admitted) copy(path);

  const discovery = { ...process.env, HOME: home, npm_config_cache: discover, npm_config_logs_dir: discover };
  const npmDirectory = join(execFileSync("npm", ["root", "-g"], { env: discovery, encoding: "utf8" }).trim(), "npm");
  const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
  const tar = JSON.parse(readFileSync(join(npmDirectory, DEPENDENCY_DIRECTORY, "tar", MANIFEST_PATH), "utf8"));

  writeFileSync(join(repository, ".nvmrc"), `${process.versions.node}\n`);
  writeFileSync(join(repository, MANIFEST_PATH), JSON.stringify({
    engines: { node: process.versions.node, npm: npm.version },
    packageManager: `npm@${npm.version}`
  }));
  const downloads = join(repository, configuration);
  writeFileSync(downloads, readFileSync(downloads, "utf8").replace(/^NPM_TAR_VERSION=.*$/m, `NPM_TAR_VERSION=${tar.version}`));

  const executable = join(bin, "toolchain.fixture.sh");
  copyFileSync(join(PROJECT_ROOT, fixture), executable);
  chmodSync(executable, 0o700);
  for (const command of ["rustup", "rustc", "cargo", "sleep"]) symlinkSync(executable, join(bin, command));

  const env = { ...process.env, HOME: home, PATH: `${bin}${delimiter}${process.env.PATH}`, FIXTURE_ROOT: repository, RUSTUP_HOME: rustup, CARGO_HOME: join(cache, "cargo"), npm_config_cache: npmCache, npm_config_logs_dir: join(npmCache, "_logs") };
  execFileSync("bash", [executable], { cwd: repository, env });

  const run = (script) => spawnSync("bash", [script], { cwd: repository, env, encoding: "utf8" });
  return { cache, deps, downloads, run };
}

test(messages.logText("test.docker.fresh_cache"), (context) => {
  const { cache, deps, downloads, run } = environment(context);
  assert.deepEqual(readdirSync(cache), []);

  const started = run(bootstrap);
  assert.equal(started.status, 0, started.stderr);
  assert.equal(started.stdout, "infinity\n");
  assert.deepEqual(readdirSync(cache), [".ousia-toolchain"]);

  writeFileSync(join(deps, "fixture"), "installed");
  assert.equal(run(verifier).status, 0);

  writeFileSync(downloads, `${readFileSync(downloads, "utf8")}\n`);
  assert.notEqual(run(verifier).status, 0);
});

test(messages.logText("test.docker.unregistered_cache"), (context) => {
  const { cache, deps, run } = environment(context);
  writeFileSync(join(deps, "fixture"), "unregistered");

  const rejected = run(bootstrap);
  assert.notEqual(rejected.status, 0);
  assert.equal(rejected.stderr.trim(), join(DEPENDENCY_DIRECTORY, "fixture"));
  assert.equal(readFileSync(join(cache, ".ousia-toolchain"), "utf8"), "");
  assert.equal(readFileSync(join(deps, "fixture"), "utf8"), "unregistered");
});
