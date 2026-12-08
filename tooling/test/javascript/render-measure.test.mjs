/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { fork, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE, CDP } from "../../render-measure/config/contract.mjs";
import { randomBytes } from "node:crypto";
import { STORAGE } from "../../render-measure/config/storage.mjs";
import { BROKER } from "../../render-measure/config/native-broker.mjs";
import { ARCHIVE } from "../../render-measure/config/archive.mjs";
import { archiveSession, preflightArchive, verifyArchive } from "../../render-measure/src/archive.mjs";
import { openTraceWriter, startTrace } from "../../render-measure/src/trace-capture.mjs";
import { boundedBuffer, compressedPath, readCompressedJson, requireStorage, writeCompressedJson } from "../../render-measure/src/storage.mjs";
import { cleanWorkspace, withWorkspaceLock } from "../../render-measure/src/workspace.mjs";
import { captureScenario } from "../../render-measure/src/scenario.mjs";

function fixture(abort, failStop = false) {
  let stops = 0, attached = false;
  const debuggerApi = Object.assign(new EventEmitter(), {
    attach: () => {
      attached = true;
    },
    detach: () => {
      attached = false;
    },
    isAttached: () => attached,
    async sendCommand(method) {
      if (method === CDP.traceStart) {
        debuggerApi.emit("message", {}, CDP.traceUsage, { percentFull: 0.1, eventCount: 1 });
        abort.abort();
      }
      if (method === CDP.traceEnd) {
        stops += 1;
        if (failStop) throw new Error(messages.errorText("tooling.render_measure.unavailable", "synthetic stop"));
        debuggerApi.emit("message", {}, CDP.traceData, {
          value: [
            { name: "synthetic", ph: "I" }
          ]
        });
        debuggerApi.emit("message", {}, CDP.traceComplete, { dataLossOccurred: false });
      }
      return {};
    }
  });
  const contents = Object.assign(new EventEmitter(), {
    debugger: debuggerApi,
    getZoomFactor: () => 1,
    isDestroyed: () => false,
    executeJavaScript: async () => ({})
  });
  const bounds = { x: 0, y: 0, width: 900, height: 700 };
  const window = Object.assign(new EventEmitter(), {
    webContents: contents,
    getBounds: () => bounds,
    getContentBounds: () => bounds,
    getMinimumSize: () => [400, 400],
    isDestroyed: () => false,
    isMaximized: () => false,
    isFullScreen: () => false,
    isVisible: () => true
  });
  const electron = {
    app: {
      getAppMetrics: () => []
    },
    screen: {
      getDisplayMatching: () => ({ id: 1, scaleFactor: 1 })
    },
    contentTracing: {
      getCategories: async () => ["cc"]
    }
  };
  return {
    electron,
    window,
    stops: () => stops
  };
}

for (const failStop of [false, true]) test(`trace cancellation releases observers (stop failure: ${failStop})`, async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-measure-test-"));
  const abort = new AbortController();
  const { electron, window, stops } = fixture(abort, failStop);
  try {
    const status = await captureScenario(/** @type {typeof import("electron")} */ (/** @type {unknown} */ (electron)), /** @type {Electron.BrowserWindow} */ (/** @type {unknown} */ (window)), directory, "idle", "low", "synthetic", abort.signal);
    assert.equal(status.state, "cancelled");
    assert.equal(stops(), 1);
    assert.equal(window.listenerCount("resize"), 0);
    assert.equal(window.listenerCount("will-resize"), 0);
    assert.equal(window.webContents.debugger.listenerCount("message"), 0);
    assert.equal(window.webContents.debugger.isAttached(), false);
    assert.equal(readCompressedJson(join(directory, CAPTURE.trace)).metadata.dataLossOccurred, failStop);
    assert.equal(JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8")).coverage.chromium, failStop ? "failed" : "captured-unverified");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

for (const failStart of [false, true]) test(`native failure prevents capture at startup or rejects incomplete capture (startup failure: ${failStart})`, async (context) => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-native-coverage-test-"));
  const abort = new AbortController();
  const { electron, window, stops } = fixture(abort);
  let clock = 0n;
  const step = BigInt(CAPTURE.durationMs + CAPTURE.actionMs) * BigInt(CAPTURE.nanosecondsPerMillisecond);
  context.mock.method(process.hrtime, "bigint", () => (clock += step));
  const send = window.webContents.debugger.sendCommand.bind(window.webContents.debugger);
  window.webContents.debugger.sendCommand = async (method) => {
    if (method !== CDP.traceStart) return send(method);
    window.webContents.debugger.emit("message", {}, CDP.traceUsage, { percentFull: 0.1, eventCount: 1 });
    return {};
  };
  const failure = { message: "synthetic native startup failure" };
  const records = [
    { pid: 1, status: "no-samples", stderr: "" }
  ];
  const raw = { state: "captured-unverified", rawEtl: "gpu.etl" };
  let nativeStops = 0;
  const traceCommand = window.webContents.debugger.sendCommand.bind(window.webContents.debugger);
  window.webContents.debugger.sendCommand = async (method) => {
    if (method === CDP.traceEnd) assert.equal(nativeStops, 1);
    return traceCommand(method);
  };
  const broker = {
    async start() {
      return {
        initial: { presentMon: failStart ? "startup-failed" : "started", raw: "started", presentMonError: failStart ? failure : null },
        async stop() {
          nativeStops += 1;
          return { records: failStart ? null : records, raw, reason: "scenario-finished", presentMonError: failStart ? failure : null };
        }
      };
    }
  };
  try {
    const status = await captureScenario(/** @type {typeof import("electron")} */ (/** @type {unknown} */ (electron)), /** @type {Electron.BrowserWindow} */ (/** @type {unknown} */ (window)), directory, "idle", "low", "synthetic", abort.signal, null, () => {}, {}, broker);
    assert.equal(status.state, failStart ? "failed" : "invalid-native-coverage");
    assert.equal(status.coverage.chromium, failStart ? "not-started" : "captured-unverified");
    assert.equal(status.coverage.native, failStart ? "startup-failed" : "no-samples");
    assert.equal(status.coverage.rawNative, "captured-unverified");
    assert.equal(stops(), failStart ? 0 : 1);
    assert.equal(nativeStops, 1);
    assert.equal(window.listenerCount("resize"), 0);
    const saved = JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8"));
    assert.deepEqual(saved.native.final.records, failStart ? null : records);
    assert.deepEqual(saved.native.final.raw, raw);
    assert.deepEqual(saved.native.final.presentMonError, failStart ? failure : null);
    assert.equal(saved.native.final.complete, false);
  } finally {
    context.mock.restoreAll();
    rmSync(directory, { recursive: true, force: true });
  }
});

for (const rawFails of [false, true]) test(`required detailed native capture starts only after raw ETW is ready (${rawFails})`, async (context) => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-native-ready-test-"));
  const abort = new AbortController();
  const { electron, window, stops } = fixture(abort);
  let clock = 0n, nativeStops = 0;
  const step = BigInt(CAPTURE.durationMs + CAPTURE.actionMs) * BigInt(CAPTURE.nanosecondsPerMillisecond);
  context.mock.method(process.hrtime, "bigint", () => (clock += step));
  const send = window.webContents.debugger.sendCommand.bind(window.webContents.debugger);
  window.webContents.debugger.sendCommand = async (method) => {
    if (method !== CDP.traceStart) return send(method);
    window.webContents.debugger.emit("message", {}, CDP.traceUsage, { percentFull: 0.1, eventCount: 1 });
    return {};
  };
  const records = [
    { pid: 1, status: "captured-unverified" }
  ];
  const raw = { state: rawFails ? "failed-or-partial" : "captured-unverified", rawEtl: "gpu.etl" };
  const broker = {
    async start() {
      return {
        initial: { presentMon: "started", raw: rawFails ? "startup-failed" : "started" },
        async stop() {
          nativeStops += 1;
          return { records, raw, reason: "scenario-finished" };
        }
      };
    }
  };
  try {
    const status = await captureScenario(/** @type {typeof import("electron")} */ (/** @type {unknown} */ (electron)), /** @type {Electron.BrowserWindow} */ (/** @type {unknown} */ (window)), directory, "idle", "detailed", "synthetic", abort.signal, null, () => {}, {}, broker);
    assert.equal(status.state, rawFails ? "failed" : "captured-unverified");
    assert.equal(status.coverage.native, rawFails ? "not-measured" : "captured-unverified");
    assert.equal(status.coverage.chromium, rawFails ? "not-started" : "captured-unverified");
    assert.equal(status.native.final.complete, !rawFails);
    assert.equal(stops(), rawFails ? 0 : 1);
    assert.equal(nativeStops, 1);
  } finally {
    context.mock.restoreAll();
    rmSync(directory, { recursive: true, force: true });
  }
});

test("trace data is compressed directly and oversized batches are marked incomplete before writing", () => {
  const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const path = join(directory, CAPTURE.trace), target = compressedPath(path);
    const writer = openTraceWriter(target, 1024);
    writer.append([
      { name: "first", ph: "I" }
    ]);
    writer.append([
      { name: randomBytes(4096).toString("hex"), ph: "I" }
    ]);
    const result = writer.finish(false);
    assert.equal(result.limited, true);
    assert.equal(result.events, 1);
    assert.ok(statSync(target).size <= 1024);
    assert.equal(existsSync(path), false);
    assert.deepEqual(readCompressedJson(path), {
      traceEvents: [
        { name: "first", ph: "I" }
      ],
      metadata: { dataLossOccurred: true, storageLimited: true }
    });
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Chromium loss and missing completion fields invalidate a trace even below the storage limit", async () => {
  for (const completion of [
    { dataLossOccurred: true },
    {},
    { dataLossOccurred: false }
  ]) {
    const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
    const debuggerApi = Object.assign(new EventEmitter(), {
      async sendCommand(method, parameters) {
        if (method === CDP.traceStart) {
          assert.equal(parameters.traceConfig.traceBufferSizeInKb, CAPTURE.detailedTraceBufferKb);
          assert.equal(parameters.traceConfig.recordMode, CDP.traceRecordMode);
        }
        if (method === CDP.traceEnd) {
          debuggerApi.emit("message", {}, CDP.traceData, {
            value: [
              { name: "synthetic" }
            ]
          });
          debuggerApi.emit("message", {}, CDP.traceComplete, completion);
        }
        return {};
      }
    });
    try {
      const path = join(directory, CAPTURE.trace);
      const stop = await startTrace(/** @type {Parameters<typeof startTrace>[0]} */ (/** @type {unknown} */ (debuggerApi)), compressedPath(path), STORAGE.traceBytes, ["cc"], CAPTURE.detailedTraceBufferKb, []);
      const result = await stop();
      assert.equal(result.limited, false);
      assert.equal(result.dataLoss, completion.dataLossOccurred !== false);
      assert.equal(result.complete, completion.dataLossOccurred === false);
      assert.deepEqual(result.protocolCompletion, completion);
      assert.equal(Boolean(result.failure), completion.dataLossOccurred !== false);
      assert.equal(readCompressedJson(path).traceEvents.length, 1);
      assert.equal(debuggerApi.listenerCount("message"), 0);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});

test("trace members are concatenated into one valid JSON document", () => {
  const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const path = join(directory, CAPTURE.trace);
    const writer = openTraceWriter(compressedPath(path), 4096);
    writer.append([
      { name: "first" }
    ]);
    writer.append([
      { name: "second" },
      { name: "third" }
    ]);
    assert.equal(writer.finish(false).dataLoss, false);
    assert.deepEqual(readCompressedJson(path).traceEvents, [
      { name: "first" },
      { name: "second" },
      { name: "third" }
    ]);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("retention budget rejects an oversized existing session without deleting it", () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const path = join(root, "old-session.zip");
    writeFileSync(path, "");
    truncateSync(path, STORAGE.retainedBytes);
    assert.throws(() => requireStorage(root));
    assert.equal(statSync(path).size, STORAGE.retainedBytes);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("native output buffer discards bytes beyond its fixed limit", () => {
  const buffer = boundedBuffer(5);
  buffer.push(Buffer.from("abc"));
  buffer.push(Buffer.from("defg"));
  buffer.push(Buffer.from("h"));
  assert.equal(buffer.bytes().toString(), "abcde");
  assert.equal(buffer.limited, true);
});

test("verified XZ archive replaces only the newly archived results", async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const directory = join(root, "session-test"), results = join(directory, "results");
    mkdirSync(join(results, "nested"), { recursive: true });
    writeFileSync(join(results, "status.json"), "{}\n");
    writeFileSync(join(results, "nested", "binary"), randomBytes(4096));
    writeFileSync(join(root, "old-session.zip"), "preserve");
    const archive = await archiveSession(results, directory);
    assert.ok(existsSync(archive.path));
    assert.equal(archive.originalBytes, archive.stagedBytes);
    assert.equal(archive.targetMet, false);
    assert.equal(existsSync(results), false);
    assert.equal(readFileSync(join(root, "old-session.zip"), "utf8"), "preserve");
    mkdirSync(results, { recursive: true });
    writeFileSync(join(results, "status.json"), "different");
    await assert.rejects(verifyArchive(archive.path, results));
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("workspace storage is charged once within the retained root", () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const directory = join(root, "session-test"), results = join(directory, CAPTURE.results), execution = join(directory, CAPTURE.execution);
    mkdirSync(results, { recursive: true });
    mkdirSync(execution);
    const staged = join(execution, "staged"), retained = join(root, "retained");
    writeFileSync(staged, "");
    truncateSync(staged, STORAGE.sessionBytes / 2);
    writeFileSync(retained, "");
    truncateSync(retained, STORAGE.retainedBytes - STORAGE.sessionBytes / 2 - STORAGE.metadataReserveBytes - STORAGE.traceBytes);
    assert.equal(requireStorage(root, results, execution), STORAGE.traceBytes);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("maximum compression is preflighted and the ratio uses the original decoded trace bytes", async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    await preflightArchive(root);
    const directory = join(root, "session-test"), results = join(directory, CAPTURE.results);
    mkdirSync(results, { recursive: true });
    const trace = { traceEvents: Array.from({ length: 4096 }, (_, ts) => ({ name: "DrawFrame", ph: "X", ts, dur: 40 })) };
    const text = JSON.stringify(trace);
    writeCompressedJson(join(results, CAPTURE.trace), trace);
    const archive = await archiveSession(results, directory);
    assert.equal(archive.originalBytes, Buffer.byteLength(text));
    assert.ok(archive.archiveBytes * ARCHIVE.targetDivisor <= archive.originalBytes);
    assert.equal(archive.targetMet, true);
    assert.equal(existsSync(directory), false);
    assert.equal(existsSync(archive.path), true);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("workspace cleanup refuses an active measurement and preserves linked external files", async () => {
  const parent = mkdtempSync(join(tmpdir(), "render-storage-"));
  const root = join(parent, "workspace"), external = join(parent, "external");
  mkdirSync(root);
  mkdirSync(external);
  writeFileSync(join(external, "keep"), "preserve");
  writeFileSync(join(root, "artifact"), "remove");
  symlinkSync(external, join(root, "dependency"), process.platform === "win32" ? "junction" : "dir");
  try {
    await withWorkspaceLock(root, async () => {
      await assert.rejects(cleanWorkspace(root));
      await assert.rejects(withWorkspaceLock(root, () => {}));
      assert.equal(existsSync(join(root, "artifact")), true);
    });
    await cleanWorkspace(root);
    assert.equal(existsSync(root), false);
    assert.equal(readFileSync(join(external, "keep"), "utf8"), "preserve");
  } finally {
    rmSync(parent, { recursive: true, force: true });
  }
});

test("normal launch recovers a lock left by a terminated owner without deleting retained data", async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  const lock = join(root, STORAGE.workspaceLock);
  try {
    const child = spawnSync(process.execPath, ["--version"]);
    assert.equal(child.status, 0);
    writeFileSync(lock, JSON.stringify({ pid: child.pid }));
    const artifact = join(root, "artifact");
    writeFileSync(artifact, "preserve");
    await withWorkspaceLock(root, () => {
      assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, process.pid);
      assert.equal(readFileSync(artifact, "utf8"), "preserve");
    });
    assert.deepEqual(readdirSync(root), ["artifact"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});

test("a terminated lock owner can be recovered without admitting a concurrent operation", { timeout: 10000 }, async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  const lock = join(root, STORAGE.workspaceLock);
  const require = createRequire(import.meta.url);
  const child = fork(require.resolve("./fixtures/render-workspace.fixture.mjs"), [root], {
    stdio: ["ignore", "ignore", "ignore", "ipc"]
  });
  const closed = once(child, "close");
  try {
    const [pid] = await Promise.race([once(child, "message"), closed.then(() => [null])]);
    assert.equal(pid, child.pid);
    assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, child.pid);
    assert.ok(readdirSync(root).some((entry) => STORAGE.workspaceClaimPattern.test(entry)));
    await assert.rejects(withWorkspaceLock(root, () => assert.fail()));
    await assert.rejects(cleanWorkspace(root));
    child.kill();
    await closed;
    await withWorkspaceLock(root, () => {
      assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, process.pid);
    });
    assert.deepEqual(readdirSync(root), []);
  } finally {
    child.kill();
    await closed;
    rmSync(root, { recursive: true, force: true });
  }
});

test("live owners and recorded orphan processes prevent both launch and cleanup", async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  const lock = join(root, STORAGE.workspaceLock);
  const session = join(root, `${CAPTURE.sessionPrefix}test`);
  const results = join(session, CAPTURE.results);
  const broker = join(session, CAPTURE.execution, BROKER.directory);
  const forbidEntry = () => assert.fail();
  try {
    writeFileSync(lock, JSON.stringify({ pid: process.pid }));
    await assert.rejects(withWorkspaceLock(root, forbidEntry));
    await assert.rejects(cleanWorkspace(root));
    assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, process.pid);

    const child = spawnSync(process.execPath, ["--version"]);
    assert.equal(child.status, 0);
    writeFileSync(lock, JSON.stringify({ pid: child.pid }));
    mkdirSync(results, { recursive: true });
    mkdirSync(broker, { recursive: true });
    writeFileSync(join(results, CAPTURE.startupDiagnostics), JSON.stringify({ browserPid: process.pid }));
    await assert.rejects(withWorkspaceLock(root, forbidEntry));
    await assert.rejects(cleanWorkspace(root));
    assert.equal(JSON.parse(readFileSync(lock, "utf8")).pid, child.pid);

    writeFileSync(join(results, CAPTURE.processExit), JSON.stringify({ code: 0 }));
    writeFileSync(join(broker, BROKER.ready), JSON.stringify({ pid: process.pid }));
    await assert.rejects(withWorkspaceLock(root, forbidEntry));
    await assert.rejects(cleanWorkspace(root));
    assert.equal(existsSync(session), true);
    writeFileSync(join(broker, BROKER.stopped), JSON.stringify({ state: "stopped" }));
    await cleanWorkspace(root);
    assert.equal(existsSync(root), false);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
