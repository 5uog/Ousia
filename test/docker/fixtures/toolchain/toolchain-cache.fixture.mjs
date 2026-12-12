/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { PROJECT_ROOT, TEST_ROOT, MANIFEST_PATH, DEPENDENCY_DIRECTORY } from "../../../../tooling/shared/repository/config/paths.mjs";

export const toolchainCacheCases = {
  setup: {
    dockerDirectory: /** @type {const} */ ("tooling/automation/docker"),
    temporaryPrefix: "ousia-toolchain-cache-",
    repositoryDirectory: "repository",
    cacheDirectory: "cache",
    rustupDirectory: "rustup",
    binaryDirectory: "bin",
    discoveryDirectory: "discovery",
    npmDirectory: "npm",
    homeDirectory: "home",
    rustToolchainManifest: "rust-toolchain.toml",
    npmExecutable: "npm",
    globalNpmRootArguments: () => ["root", "-g"],
    tarPackageDirectory: "tar",
    nodeVersionFilename: ".nvmrc",
    tarVersionAssignment: () => /^NPM_TAR_VERSION=.*$/m,
    mockToolchainFilename: "toolchain.mock.sh",
    executablePermissions: 0o700,
    commandCases: () => ["rustup", "rustc", "cargo", "sleep"],
    cargoCacheDirectory: "cargo",
    npmLogsDirectory: "_logs",
    shellExecutable: "bash",
    shellExecutableForProbe: "bash"
  },

  dockerFreshCache: {
    expectedEmptyCacheEntries: () => [],
    expectedBootstrapOutput: /** @type {const} */ ("infinity\n"),
    expectedRegisteredCacheEntries: () => [".ousia-toolchain"],
    dependencyMarkerFilename: "fixture",
    installedDependencyMarker: "installed"
  },

  dockerUnregisteredCache: { dependencyMarkerFilename: "fixture", unregisteredDependencyMarker: "unregistered", cacheRegistrationFilename: ".ousia-toolchain", expectedRejectedRegistration: /** @type {const} */ (""), expectedUnregisteredDependencyMarker: /** @type {const} */ ("unregistered") }
};

const testData = toolchainCacheCases;

const dockerDirectory = testData.setup.dockerDirectory;
const configuration = `${dockerDirectory}/config/shell/downloads.env`;
export const bootstrap = `${dockerDirectory}/scripts/start-development.sh`;
export const verifier = `${dockerDirectory}/scripts/verify-toolchain.sh`;
const fixture = `${TEST_ROOT}/docker/mocks/toolchain.mock.sh`;

/** @param {import('node:test').TestContext} context */
export function createToolchainCacheFixture(context) {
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
  for (const path of [dockerDirectory, "tooling/shared/repository/config/paths.mjs", testData.setup.rustToolchainManifest]) copy(path);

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
