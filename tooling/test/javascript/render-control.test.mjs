/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createConnection } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createRequire } from "node:module";
import { test } from "node:test";
import { CONTROL } from "../../render-measure/config/control.mjs";
import { openTerminalControl } from "../../render-measure/src/control/terminal.mjs";
import { openCollectorControl } from "../../render-measure/src/control/receiver.mjs";

const require = createRequire(import.meta.url);
const fixture = require.resolve("./fixtures/render-control.fixture.mjs");
const testOptions = Object.freeze({ timeout: 10000 });

test("collector without stdin remains active until explicitly cancelled", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const reports = [];
  const terminal = await openTerminalControl(directory, (text) => {
    reports.push(text);
    if (text === "startup") terminal.cancel();
  });
  const child = spawn(process.execPath, [fixture], {
    env: { ...process.env, ...terminal.environment },
    stdio: ["ignore", "ignore", "pipe"]
  });
  const errors = [];
  child.stderr.on("data", (chunk) => errors.push(chunk));
  try {
    const [code, signal] = await once(child, "close");
    assert.equal(code, 0, Buffer.concat(errors).toString());
    assert.equal(signal, null);
    assert.equal(reports[0], "startup");
    assert.deepEqual(JSON.parse(reports[1]), { aborted: true, failed: false });
    assert.ok(terminal.events.some(({ event }) => event === "cancel-requested"));
  } finally {
    child.kill();
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("explicit cancellation before collector connection is retained", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const terminal = await openTerminalControl(directory, () => {});
  const abort = new AbortController();
  terminal.cancel();
  const collector = openCollectorControl(terminal.environment[CONTROL.endpointEnvironment], terminal.environment[CONTROL.tokenEnvironment], abort);
  try {
    if (!abort.signal.aborted) await once(abort.signal, "abort");
    assert.equal(abort.signal.aborted, true);
    assert.equal(collector.failure, undefined);
  } finally {
    await collector.close();
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("unauthenticated connection is rejected and authenticated transport failure aborts the collector", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  let report;
  const received = new Promise((resolve) => {
    report = resolve;
  });
  const terminal = await openTerminalControl(directory, report);
  const socket = createConnection({ path: terminal.environment[CONTROL.endpointEnvironment] });
  socket.on("error", () => {});
  socket.write(`${JSON.stringify({ type: CONTROL.frames.hello, value: "invalid" })}\n`);
  await new Promise((resolve) => socket.once("close", resolve));
  assert.ok(terminal.events.some(({ event }) => event === "connection-rejected"));
  const abort = new AbortController();
  const collector = openCollectorControl(terminal.environment[CONTROL.endpointEnvironment], terminal.environment[CONTROL.tokenEnvironment], abort);
  try {
    collector.report("connected");
    assert.equal(await received, "connected");
    const cancelled = once(abort.signal, "abort");
    await terminal.close();
    await cancelled;
    assert.equal(abort.signal.aborted, true);
    assert.ok(collector.failure instanceof Error);
  } finally {
    await collector.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("dispatcher and collector complete with closed stdin", testOptions, async () => {
  const terminalFixture = require.resolve("./fixtures/render-terminal.fixture.mjs");
  const child = spawn(process.execPath, [terminalFixture, "dispatch"], {
    stdio: ["ignore", "pipe", "pipe"]
  });
  const output = [], errors = [];
  child.stdout.on("data", (chunk) => output.push(chunk));
  child.stderr.on("data", (chunk) => errors.push(chunk));
  try {
    const [code, signal] = await once(child, "close");
    assert.equal(code, 0, Buffer.concat(errors).toString());
    assert.equal(signal, null);
    const [startup, result] = Buffer.concat(output).toString("utf8").trim().split(/\r?\n/u);
    assert.equal(startup, "startup");
    assert.deepEqual(JSON.parse(result), { aborted: true, failed: false });
  } finally {
    child.kill();
  }
});
