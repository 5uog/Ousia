/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { PROJECT_ROOT, TEST_ROOT } from "../../tooling/shared/repository/config/paths.mjs";
import { developmentElectronCommand } from "../../tooling/automation/build/desktop/electron.mjs";
import messages from "../../tooling/shared/messages/catalog.cjs";
import { bootstrapCases as testData } from "./fixtures/toolchain/bootstrap.fixture.mjs";

test(messages.logText("test.docker.committed_source"), context => {
  const samples = testData.dockerCommittedSource;
  const root = mkdtempSync(join(tmpdir(), samples.temporaryPrefix));
  context.after(() => rmSync(root, { recursive: true, force: true }));

  const repository = join(root, samples.repositoryDirectory);
  const scripts = join(repository, samples.scriptsDirectory);
  const bootstrap = join(scripts, samples.bootstrapFilename);
  const payload = join(repository, samples.payloadFilename);
  const home = join(root, samples.homeDirectory);
  mkdirSync(scripts, { recursive: true });
  mkdirSync(home);

  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: join(home, samples.gitConfigFilename), GIT_CONFIG_NOSYSTEM: samples.disableSystemGitConfig };
  const git = args => execFileSync(samples.gitExecutable, args, { cwd: repository, env, stdio: "pipe" });

  git(samples.initializeRepositoryArguments());
  copyFileSync(join(PROJECT_ROOT, "tooling/automation/docker/scripts/start-build.sh"), bootstrap);
  copyFileSync(join(PROJECT_ROOT, TEST_ROOT, samples.buildFixturePath), join(scripts, samples.buildScriptFilename));
  writeFileSync(payload, samples.committedPayload);

  git(samples.stageArguments());
  git(samples.commitArguments());
  writeFileSync(payload, samples.workingTreePayload);

  const workspace = join(root, samples.workspaceDirectory);
  const run = destination => spawnSync(samples.shellExecutable, [bootstrap, join(repository, samples.gitMetadataDirectory), destination], { env, encoding: "utf8" });
  const result = run(workspace);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, samples.expectedBuildOutput);
  assert.equal(readFileSync(join(workspace, samples.payloadFilename), "utf8"), samples.expectedWorkspacePayload);

  writeFileSync(bootstrap, `${readFileSync(bootstrap, "utf8")}\n`);
  assert.notEqual(run(join(root, samples.rejectedWorkspaceDirectory)).status, 0);
});

test(messages.logText("test.docker.development_launch"), () => {
  const samples = testData.dockerDevelopmentLaunch;
  const executable = samples.executable;
  const args = samples.args();
  const host = { executable, args };
  const container = samples.container();

  assert.deepEqual(developmentElectronCommand(executable, args, samples.linuxPlatform, samples.hostEnvironment()), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.windowsPlatform, container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.macPlatform, container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.linuxPlatform, { ...container, DISPLAY: samples.displayAddress }), {
    executable,
    args: [samples.disableSandboxArgument, ...args]
  });
  assert.deepEqual(developmentElectronCommand(executable, args, samples.linuxPlatform, container), {
    executable: samples.virtualDisplayExecutable,
    args: [samples.autoDisplayArgument, executable, samples.disableSandboxArgument, ...args]
  });
});
