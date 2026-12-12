/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CARGO_EXECUTION } from "../../../tooling/repository/config/cargo.mjs";
import { runCargo } from "../../../tooling/repository/src/execution/cargo.mjs";
import { cargoFixture } from "../fixtures/config/cargo.fixture.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { createCargoExecutionFixture } from "../fixtures/quality/cargo-execution.fixture.mjs";

test(messages.logText("test.cargo.execution"), (t) => {
  const { root, bin, env } = createCargoExecutionFixture(t);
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
  const failing = [cargoFixture.exitScript, marker, String(cargoFixture.exitCode), cargoFixture.markerContent];
  assert.throws(() => runCargo(failing, {
    ...options,
    env: { ...env, [cargoFixture.pathEnvironment]: bin }
  }), { message: messages.errorText("tooling.command", CARGO_EXECUTION.command, cargoFixture.exitCode) });
  assert.equal(readFileSync(marker, "utf8"), cargoFixture.markerContent);
});
