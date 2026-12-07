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
import { PassThrough } from "node:stream";
import { createRequire } from "node:module";
import { test } from "node:test";
import { CONTROL } from "../../render-measure/config/control.mjs";
import { openTerminalControl } from "../../render-measure/src/control/terminal.mjs";
import { openCollectorControl } from "../../render-measure/src/control/receiver.mjs";

const require = createRequire(import.meta.url);
const fixture = require.resolve("./fixtures/render-control.fixture.mjs");
const testOptions = Object.freeze({ timeout: 10000 });

for (const input of [
  [],
  ["manual-resize", "detailed", "日本語の条件", "quit"]
]) test(`a collector without stdin receives terminal input and EOF without aborting (${input.length} lines)`, testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const source = new PassThrough();
  const reports = [];
  const terminal = await openTerminalControl(directory, source, (text) => reports.push(text));
  const child = spawn(process.execPath, [fixture], {
    env: { ...process.env, ...terminal.environment },
    stdio: ["ignore", "ignore", "pipe"]
  });
  const errors = [];
  child.stderr.on("data", (chunk) => errors.push(chunk));
  try {
    source.end(input.length ? `${input.join("\r\n")}\r\n` : "");
    const [code, signal] = await once(child, "close");
    assert.equal(code, 0, Buffer.concat(errors).toString());
    assert.equal(signal, null);
    assert.equal(reports[0], "startup");
    assert.deepEqual(JSON.parse(reports[1]), { input, aborted: false, failed: false });
    assert.ok(terminal.events.some(({ event }) => event === "terminal-eof"));
    assert.ok(!terminal.events.some(({ event }) => event === "cancel-requested"));
  } finally {
    child.kill();
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("explicit cancellation is delivered before terminal attachment and releases pending reads", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const source = new PassThrough();
  const terminal = await openTerminalControl(directory, source, () => {});
  const abort = new AbortController();
  terminal.cancel();
  const collector = openCollectorControl(terminal.environment[CONTROL.endpointEnvironment], terminal.environment[CONTROL.tokenEnvironment], abort);
  try {
    assert.equal(await collector.next(), undefined);
    assert.equal(abort.signal.aborted, true);
    assert.equal(collector.failure, undefined);
    assert.ok(!terminal.events.some(({ event }) => event === "terminal-attached"));
  } finally {
    await collector.close();
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("an unauthenticated connection is rejected and an authenticated transport failure releases pending reads", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const source = new PassThrough();
  const terminal = await openTerminalControl(directory, source, () => {});
  const socket = createConnection({ path: terminal.environment[CONTROL.endpointEnvironment] });
  socket.on("error", () => {});
  socket.write(`${JSON.stringify({ type: CONTROL.frames.hello, value: "invalid" })}\n`);
  await new Promise((resolve) => socket.once("close", resolve));
  assert.ok(terminal.events.some(({ event }) => event === "connection-rejected"));
  const abort = new AbortController();
  const collector = openCollectorControl(terminal.environment[CONTROL.endpointEnvironment], terminal.environment[CONTROL.tokenEnvironment], abort);
  try {
    source.write("idle\n");
    assert.equal(await collector.next(), "idle");
    const pending = collector.next();
    await terminal.close();
    assert.equal(await pending, undefined);
    assert.equal(abort.signal.aborted, true);
    assert.ok(collector.failure instanceof Error);
  } finally {
    await collector.close();
    rmSync(directory, { recursive: true, force: true });
  }
});


test("the dispatcher inherits the real terminal stream while the collector has no stdin", testOptions, async () => {
  const terminalFixture = require.resolve("./fixtures/render-terminal.fixture.mjs");
  const child = spawn(process.execPath, [terminalFixture, "dispatch"], {
    stdio: ["pipe", "pipe", "pipe"]
  });
  const output = [], errors = [];
  child.stdout.on("data", (chunk) => output.push(chunk));
  child.stderr.on("data", (chunk) => errors.push(chunk));
  const input = ["scroll", "low", "比較条件", "quit"];
  child.stdin.end(`${input.join("\r\n")}\r\n`);
  try {
    const [code, signal] = await once(child, "close");
    assert.equal(code, 0, Buffer.concat(errors).toString());
    assert.equal(signal, null);
    const [startup, result] = Buffer.concat(output).toString("utf8").trim().split(/\r?\n/u);
    assert.equal(startup, "startup");
    assert.deepEqual(JSON.parse(result), { input, aborted: false, failed: false });
  } finally {
    child.kill();
  }
});

test("a cancellation remains explicit after ordinary terminal EOF", testOptions, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-control-"));
  const source = new PassThrough();
  const terminal = await openTerminalControl(directory, source, () => {});
  const abort = new AbortController();
  const collector = openCollectorControl(terminal.environment[CONTROL.endpointEnvironment], terminal.environment[CONTROL.tokenEnvironment], abort);
  try {
    source.end("idle\n");
    assert.equal(await collector.next(), "idle");
    assert.equal(await collector.next(), undefined);
    assert.equal(abort.signal.aborted, false);
    const cancelled = once(abort.signal, "abort");
    terminal.cancel();
    await cancelled;
    assert.equal(abort.signal.aborted, true);
    assert.equal(collector.failure, undefined);
  } finally {
    await collector.close();
    await terminal.close();
    rmSync(directory, { recursive: true, force: true });
  }
});
