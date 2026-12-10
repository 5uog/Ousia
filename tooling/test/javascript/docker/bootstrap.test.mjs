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

test(messages.logText("test.docker.committed_source"), context => {
  const root = mkdtempSync(join(tmpdir(), "ousia-build-bootstrap-"));
  context.after(() => rmSync(root, { recursive: true, force: true }));

  const repository = join(root, "repository");
  const scripts = join(repository, "tooling/docker/scripts");
  const bootstrap = join(scripts, "start-build.sh");
  const payload = join(repository, "payload.txt");
  const home = join(root, "home");
  mkdirSync(scripts, { recursive: true });
  mkdirSync(home);

  const env = { ...process.env, HOME: home, GIT_CONFIG_GLOBAL: join(home, "gitconfig"), GIT_CONFIG_NOSYSTEM: "1" };
  const git = args => execFileSync("git", args, { cwd: repository, env, stdio: "pipe" });

  git(["init"]);
  copyFileSync(join(PROJECT_ROOT, "tooling/docker/scripts/start-build.sh"), bootstrap);
  copyFileSync(join(PROJECT_ROOT, TEST_ROOT, "docker/shell/build.fixture.sh"), join(scripts, "build.sh"));
  writeFileSync(payload, "committed\n");

  git(["add", "."]);
  git(["-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "commit", "-m", "fixture"]);
  writeFileSync(payload, "modified\n");

  const workspace = join(root, "workspace");
  const run = destination => spawnSync("bash", [bootstrap, join(repository, ".git"), destination], { env, encoding: "utf8" });
  const result = run(workspace);

  assert.equal(result.status, 0, result.stderr);
  assert.equal(result.stdout, "committed\n");
  assert.equal(readFileSync(join(workspace, "payload.txt"), "utf8"), "committed\n");

  writeFileSync(bootstrap, `${readFileSync(bootstrap, "utf8")}\n`);
  assert.notEqual(run(join(root, "rejected")).status, 0);
});

test(messages.logText("test.docker.development_launch"), () => {
  const executable = "/fixture/electron";
  const args = ["/fixture/application", "--development"];
  const host = { executable, args };
  const container = { OUSIA_DOCKER_HEADLESS: "1" };

  assert.deepEqual(developmentElectronCommand(executable, args, "linux", {}), host);
  assert.deepEqual(developmentElectronCommand(executable, args, "win32", container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, "darwin", container), host);
  assert.deepEqual(developmentElectronCommand(executable, args, "linux", { ...container, DISPLAY: ":1" }), {
    executable,
    args: ["--no-sandbox", ...args]
  });
  assert.deepEqual(developmentElectronCommand(executable, args, "linux", container), {
    executable: "xvfb-run",
    args: ["-a", executable, "--no-sandbox", ...args]
  });
});
