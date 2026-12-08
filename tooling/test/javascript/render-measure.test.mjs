/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter, once } from "node:events";
import { fork, spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import messages from "../../messages/src/catalog.cjs";
import { PERFETTO } from "../../render-measure/config/perfetto.mjs";
import { perfettoTraceConfig } from "../../render-measure/src/trace/perfetto.mjs";
import { CAPTURE, CDP } from "../../render-measure/config/contract.mjs";
import { createHash, randomBytes } from "node:crypto";
import { gzipSync } from "node:zlib";
import { STORAGE } from "../../render-measure/config/storage.mjs";
import { BROKER } from "../../render-measure/config/native-broker.mjs";
import { ARCHIVE } from "../../render-measure/config/archive.mjs";
import { archiveSession, preflightArchive, verifyArchive } from "../../render-measure/src/archive.mjs";
import { saveTraceStream, startTrace } from "../../render-measure/src/trace-capture.mjs";
import { compressedPath, readCompressedJson, writeCompressedJson } from "../../render-measure/src/storage.mjs";
import { cleanWorkspace, retirePreviousMeasurements, withWorkspaceLock } from "../../render-measure/src/workspace.mjs";
import { captureScenario } from "../../render-measure/src/scenario.mjs";

/** @param {any} document @param {{dataLossOccurred?: boolean}} [completion] */
function streamFixture(document, completion = { dataLossOccurred: false }) {
  const data = gzipSync(JSON.stringify(document));
  const handle = "synthetic-stream";
  let offset = 0, closed = false;
  return {
    data,
    completion: { ...completion, stream: handle, traceFormat: CDP.traceFormat, streamCompression: CDP.traceCompression },
    read() {
      const next = Math.min(data.length, offset + Math.max(1, Math.floor(data.length / 3)));
      const chunk = data.subarray(offset, next);
      offset = next;
      return { data: chunk.toString("base64"), base64Encoded: true, eof: offset === data.length };
    },
    close() {
      closed = true;
    },
    closed: () => closed
  };
}

function fixture(abort, failStop = false) {
  const stream = streamFixture({
    traceEvents: [
      { name: "synthetic", ph: "I" }
    ]
  });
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
        debuggerApi.emit("message", {}, CDP.traceComplete, stream.completion);
      }
      if (method === CDP.streamRead) return stream.read();
      if (method === CDP.streamClose) stream.close();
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
    assert.equal(status.traceStorage.dataLoss, failStop);
    if (failStop) assert.equal(readCompressedJson(join(directory, CAPTURE.trace)), null);
    else assert.equal(readCompressedJson(join(directory, CAPTURE.trace)).traceEvents.length, 1);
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

test("large Chromium streams retain every byte and close the native handle", async () => {
  const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const document = {
      traceEvents: [
        { name: randomBytes(1024 * 1024).toString("hex") }
      ]
    };
    const stream = streamFixture(document);
    const path = join(directory, CAPTURE.trace), target = compressedPath(path);
    const api = {
      async sendCommand(method) {
        if (method === CDP.streamRead) return stream.read();
        if (method === CDP.streamClose) stream.close();
        return {};
      }
    };
    const result = await saveTraceStream(/** @type {any} */ (api), stream.completion.stream, target);
    assert.equal(result.failure, null);
    assert.equal(result.eof, true);
    assert.equal(result.bytes, stream.data.length);
    assert.equal(stream.closed(), true);
    assert.deepEqual(readFileSync(target), stream.data);
    assert.deepEqual(readCompressedJson(path), document);
    assert.equal(existsSync(path), false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Perfetto configuration matches independently serialized pinned protocol fixtures", () => {
  // SHA-256 references generated using the pinned Perfetto protobuf field definitions
  // and Google's protobuf serializer, independent of the application encoder.
  const low = perfettoTraceConfig(["cc"], CAPTURE.traceBufferKb, "linux");
  const detailed = ["cc", CDP.memoryCategory];
  const digest = (encoded) => createHash("sha256").update(Buffer.from(encoded, "base64")).digest("hex");
  assert.equal(digest(low), "125d59f304c8fa205843b6b169ba3745bd00169d2d99f87337c3edfaa8ef48ec");
  for (const platform of [/** @type {const} */ ("win32"), /** @type {const} */ ("darwin")]) {
    assert.equal(digest(perfettoTraceConfig(detailed, CAPTURE.detailedTraceBufferKb, platform)), "eba95766c688c71a6b93ebfe68378c6c8e18475ca88a4036f8a85e8b50c5da3a");
  }
});

test("Chromium loss and missing completion fields invalidate a fully transferred trace", async () => {
  for (const completion of [
    { dataLossOccurred: true },
    {},
    { dataLossOccurred: false }
  ]) {
    const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
    const stream = streamFixture({
      traceEvents: [
        { name: "synthetic" }
      ]
    }, completion);
    const debuggerApi = Object.assign(new EventEmitter(), {
      async sendCommand(method, parameters) {
        if (method === CDP.traceStart) {
          assert.equal(parameters.perfettoConfig, perfettoTraceConfig(["cc"], CAPTURE.detailedTraceBufferKb));
          assert.equal(parameters.tracingBackend, PERFETTO.backend);
          assert.equal(parameters.traceConfig, undefined);
          assert.equal(parameters.transferMode, CDP.traceTransfer);
          assert.equal(parameters.streamCompression, CDP.traceCompression);
        }
        if (method === CDP.traceEnd) debuggerApi.emit("message", {}, CDP.traceComplete, stream.completion);
        if (method === CDP.streamRead) return stream.read();
        if (method === CDP.streamClose) stream.close();
        return {};
      }
    });
    try {
      const path = join(directory, CAPTURE.trace);
      const stop = await startTrace(/** @type {Parameters<typeof startTrace>[0]} */ (/** @type {unknown} */ (debuggerApi)), compressedPath(path), ["cc"], CAPTURE.detailedTraceBufferKb, []);
      const result = await stop();
      assert.equal(result.dataLoss, completion.dataLossOccurred !== false);
      assert.equal(result.complete, completion.dataLossOccurred === false);
      assert.deepEqual(result.protocolCompletion, stream.completion);
      assert.equal(Boolean(result.failure), completion.dataLossOccurred !== false);
      assert.equal(readCompressedJson(path).traceEvents.length, 1);
      assert.equal(stream.closed(), true);
      assert.equal(debuggerApi.listenerCount("message"), 0);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});

test("partial stream failures preserve the bytes received and close the handle", async () => {
  const directory = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const stream = streamFixture({
      traceEvents: [
        { name: "synthetic" }
      ]
    });
    let reads = 0;
    const api = {
      async sendCommand(method) {
        if (method === CDP.streamClose) {
          stream.close();
          return {};
        }
        if (reads++ === 0) return stream.read();
        throw new Error(messages.errorText("tooling.render_measure.unavailable", CDP.streamRead));
      }
    };
    const target = compressedPath(join(directory, CAPTURE.trace));
    const result = await saveTraceStream(/** @type {any} */ (api), stream.completion.stream, target);
    assert.equal(result.eof, false);
    assert.ok(result.failure);
    assert.ok(result.bytes > 0);
    assert.deepEqual(readFileSync(target), stream.data.subarray(0, result.bytes));
    assert.equal(stream.closed(), true);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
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

test("a new measurement retires previous owned sessions and keeps unrelated files", async () => {
  const root = mkdtempSync(join(tmpdir(), "render-storage-"));
  try {
    const old = join(root, `${CAPTURE.sessionPrefix}Ab123z`);
    mkdirSync(old);
    writeFileSync(`${old}${ARCHIVE.suffix}`, "old");
    writeFileSync(`${old}${ARCHIVE.legacySuffix}`, "old");
    writeFileSync(join(root, "unrelated.txt"), "keep");
    await withWorkspaceLock(root, (locked) => retirePreviousMeasurements(locked));
    assert.deepEqual(readdirSync(root), ["unrelated.txt"]);
  } finally {
    rmSync(root, { recursive: true, force: true });
  }
});
