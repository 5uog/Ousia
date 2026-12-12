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
import { PROJECT_ROOT, TEST_ROOT } from "../../../repository/config/paths.mjs";
import { developmentElectronCommand } from "../../../build/src/desktop/electron.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { bootstrapCases as testData } from "../fixtures/docker/bootstrap.fixture.mjs";

test(messages.logText("test.docker.committed_source"), context => {
  const samples = testData.dockerCommittedSource;
  const root = mkdtempSync(join(tmpdir(), samples.joinSecond));
  context.after(() => rmSync(root, { recursive: true, force: true }));

  const repository = join(root, samples.joinSecondRepository);
  const scripts = join(repository, samples.joinSecondScripts);
  const bootstrap = join(scripts, samples.joinSecondStartBuildSh);
  const payload = join(repository, samples.joinSecondPayloadTxt);
  const home = join(root, samples.joinSecondHome);
  mkdirSync(scripts, { recursive: true });
  mkdirSync(home);

  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: join(home, samples.joinSecondGitconfig), GIT_CONFIG_NOSYSTEM: samples.gITCONFIGNOSYSTEM };
  const git = args => execFileSync(samples.execFileSync, args, { cwd: repository, env, stdio: "pipe" });

  git(samples.git());
  copyFileSync(join(PROJECT_ROOT, "tooling/docker/scripts/start-build.sh"), bootstrap);
  copyFileSync(join(PROJECT_ROOT, TEST_ROOT, samples.joinThird), join(scripts, samples.joinSecondBuildSh));
  writeFileSync(payload, samples.writeFileSyncSecond);

  git(samples.git2());
  git(samples.git3());
  writeFileSync(payload, samples.writeFileSyncSecond2);

  const workspace = join(root, samples.joinSecondWorkspace);
  const run = destination => spawnSync(samples.spawnSync, [bootstrap, join(repository, samples.joinSecondGit), destination], { env, encoding: "utf8" });
  const result = run(workspace);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, samples.expectedStdout);
  assert.equal(readFileSync(join(workspace, samples.joinSecondPayloadTxt), "utf8"), samples.expectedReadFileSync);

  writeFileSync(bootstrap, `${readFileSync(bootstrap, "utf8")}\n`);
  assert.notEqual(run(join(root, samples.joinSecondRejected)).status, 0);
});

test(messages.logText("test.docker.development_launch"), () => {
  const samples = testData.dockerDevelopmentLaunch;
  const executable = samples.executable;
  const args = samples.args();
  const host = { executable, args };
  const container = samples.container();

  assert.deepEqual(developmentElectronCommand(executable, args, samples.developmentElectronCommandThird, samples.developmentElectronCommandFourth()), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.developmentElectronCommandThirdWin32, container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.developmentElectronCommandThirdDarwin, container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, samples.developmentElectronCommandThird, { ...container, DISPLAY: samples.dISPLAY }), {
    executable,
    args: [samples.argsNoSandbox, ...args]
  });
  assert.deepEqual(developmentElectronCommand(executable, args, samples.developmentElectronCommandThird, container), {
    executable: samples.executableXvfbRun,
    args: [samples.argsA, executable, samples.argsNoSandbox, ...args]
  });
});
