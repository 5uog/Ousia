/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { CARGO_EXECUTION } from "../../../repository/config/cargo.mjs";
import { runCargo } from "../../../repository/src/execution/cargo.mjs";
import { cargoFixture } from "../fixtures/config/cargo.fixture.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { cargoExecutionCases as testData } from "../fixtures/quality/cargo-execution.fixture.mjs";

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), cargoFixture.temporaryPrefix));
  t.after(() => rmSync(root, { recursive: true, force: true }));

  const home = join(root, cargoFixture.home);
  const bin = join(home, CARGO_EXECUTION.binaryDirectory);
  const empty = join(root, cargoFixture.empty);
  const extension = process.platform === "win32" ? CARGO_EXECUTION.windowsExtension : testData.setup.extension;
  const executable = join(bin, `${CARGO_EXECUTION.command}${extension}`);
  mkdirSync(bin, { recursive: true });
  mkdirSync(empty);
  copyFileSync(process.execPath, executable);

  /** @type {string[]} */
  const excluded = [cargoFixture.pathEnvironment, CARGO_EXECUTION.overrideEnvironment, CARGO_EXECUTION.homeEnvironment];
  const environment = Object.fromEntries(Object.entries(process.env).filter(([name]) => !excluded.includes(name.toUpperCase())));
  const env = { ...environment, [cargoFixture.pathEnvironment]: empty, [CARGO_EXECUTION.homeEnvironment]: home };

  return { root, bin, env };
}

test(messages.logText("test.cargo.execution"), (t) => {
  const samples = testData.cargoExecution;
  const { root, bin, env } = fixture(t);
  const args = [...cargoFixture.arguments];
  /** @type {import("node:child_process").SpawnSyncOptionsWithStringEncoding} */
  const options = {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
    env
  };

  assert.equal(runCargo(args, options).stdout.trim(), process.version);

  const available = { ...env, [cargoFixture.pathEnvironment]: bin, [CARGO_EXECUTION.homeEnvironment]: join(root, cargoFixture.absent) };
  assert.equal(runCargo(args, { ...options, env: available }).stdout.trim(), process.version);

  const explicit = { ...env, [CARGO_EXECUTION.overrideEnvironment]: process.execPath };
  assert.equal(runCargo(args, { ...options, env: explicit }).stdout.trim(), process.version);

  const missing = join(root, cargoFixture.absent);
  const notFound = (error) => error instanceof Error && error.cause instanceof Error && "code" in error.cause && error.cause.code === CARGO_EXECUTION.notFound;
  assert.throws(() => runCargo(args, {
    ...options,
    env: { ...env, [CARGO_EXECUTION.overrideEnvironment]: missing }
  }), notFound);
  assert.throws(() => runCargo(args, {
    ...options,
    env: { ...env, [CARGO_EXECUTION.homeEnvironment]: missing }
  }), notFound);

  const marker = join(root, cargoFixture.marker);
  const failing = [samples.failing, cargoFixture.exitProgram, marker, String(cargoFixture.exitCode)];
  assert.throws(() => runCargo(failing, {
    ...options,
    env: { ...env, [cargoFixture.pathEnvironment]: bin }
  }), { message: messages.errorText("tooling.command", CARGO_EXECUTION.command, cargoFixture.exitCode) });
  assert.equal(readFileSync(marker, "utf8"), samples.expectedReadFileSync);
});
