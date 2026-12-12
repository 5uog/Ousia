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
import { toolchainCacheCases as testData } from "../fixtures/docker/toolchain-cache.fixture.mjs";

const dockerDirectory = testData.setup.dockerDirectory;
const configuration = `${dockerDirectory}/config/shell/downloads.env`;
const bootstrap = `${dockerDirectory}/scripts/start-development.sh`;
const verifier = `${dockerDirectory}/scripts/verify-toolchain.sh`;
const fixture = `${TEST_ROOT}/docker/shell/toolchain.fixture.sh`;

/** @param {import('node:test').TestContext} context */
function environment(context) {
  const root = mkdtempSync(join(tmpdir(), testData.setup.temporaryPrefix));
  context.after(() => rmSync(root, { recursive: true, force: true }));

  const repository = join(root, testData.setup.repositoryDirectory);
  const cache = join(root, testData.setup.cacheDirectory);
  const rustup = join(root, testData.setup.rustupDirectory);
  const bin = join(root, testData.setup.binaryDirectory);
  const discover = join(root, testData.setup.discoveryDirectory);
  const npmCache = join(cache, testData.setup.npmDirectory);
  const home = join(root, testData.setup.homeDirectory);
  const deps = join(repository, DEPENDENCY_DIRECTORY);

  for (const directory of [repository, cache, rustup, bin, home, deps]) mkdirSync(directory, { recursive: true });

  const copy = (path) => {
    const destination = join(repository, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  };
  for (const path of [dockerDirectory, "tooling/repository/config/paths.mjs", testData.setup.rustToolchainManifest]) copy(path);

  const discovery = { ...process.env, HOME: home, npm_config_cache: discover, npm_config_logs_dir: discover };
  const npmDirectory = join(execFileSync(testData.setup.npmExecutable, testData.setup.globalNpmRootArguments(), { env: discovery, encoding: "utf8" }).trim(), testData.setup.npmDirectory);
  const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
  const tar = JSON.parse(readFileSync(join(npmDirectory, DEPENDENCY_DIRECTORY, testData.setup.tarPackageDirectory, MANIFEST_PATH), "utf8"));

  writeFileSync(join(repository, testData.setup.nodeVersionFilename), `${process.versions.node}\n`);
  writeFileSync(join(repository, MANIFEST_PATH), JSON.stringify({
    engines: { node: process.versions.node, npm: npm.version },
    packageManager: `npm@${npm.version}`
  }));
  const downloads = join(repository, configuration);
  writeFileSync(downloads, readFileSync(downloads, "utf8").replace(testData.setup.tarVersionAssignment(), `NPM_TAR_VERSION=${tar.version}`));

  const executable = join(bin, testData.setup.mockToolchainFilename);
  copyFileSync(join(PROJECT_ROOT, fixture), executable);
  chmodSync(executable, testData.setup.executablePermissions);
  for (const command of testData.setup.commandCases()) symlinkSync(executable, join(bin, command));

  const env = { ...process.env, HOME: home, PATH: `${bin}${delimiter}${process.env.PATH}`, FIXTURE_ROOT: repository, RUSTUP_HOME: rustup, CARGO_HOME: join(cache, testData.setup.cargoCacheDirectory), npm_config_cache: npmCache, npm_config_logs_dir: join(npmCache, testData.setup.npmLogsDirectory) };
  execFileSync(testData.setup.shellExecutable, [executable], { cwd: repository, env });

  const run = (script) => spawnSync(testData.setup.shellExecutableForProbe, [script], { cwd: repository, env, encoding: "utf8" });
  return { cache, deps, downloads, run };
}

test(messages.logText("test.docker.fresh_cache"), (context) => {
  const samples = testData.dockerFreshCache;
  const { cache, deps, downloads, run } = environment(context);
  assert.deepEqual(readdirSync(cache), samples.expectedEmptyCacheEntries());

  const started = run(bootstrap);
  assert.equal(started.status, 0, started.stderr);
  assert.equal(started.stdout, samples.expectedBootstrapOutput);
  assert.deepEqual(readdirSync(cache), samples.expectedRegisteredCacheEntries());

  writeFileSync(join(deps, samples.dependencyMarkerFilename), samples.installedDependencyMarker);
  assert.equal(run(verifier).status, 0);

  writeFileSync(downloads, `${readFileSync(downloads, "utf8")}\n`);
  assert.notEqual(run(verifier).status, 0);
});

test(messages.logText("test.docker.unregistered_cache"), (context) => {
  const samples = testData.dockerUnregisteredCache;
  const { cache, deps, run } = environment(context);
  writeFileSync(join(deps, samples.dependencyMarkerFilename), samples.unregisteredDependencyMarker);

  const rejected = run(bootstrap);
  assert.notEqual(rejected.status, 0);
  assert.equal(rejected.stderr.trim(), join(DEPENDENCY_DIRECTORY, samples.dependencyMarkerFilename));
  assert.equal(readFileSync(join(cache, samples.cacheRegistrationFilename), "utf8"), samples.expectedRejectedRegistration);
  assert.equal(readFileSync(join(deps, samples.dependencyMarkerFilename), "utf8"), samples.expectedUnregisteredDependencyMarker);
});
