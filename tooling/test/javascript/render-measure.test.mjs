/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
import { captureScenario } from "../../render-measure/src/scenario.mjs";

function fixture(abort, failStop = false) {
  const contents = Object.assign(new EventEmitter(), {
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
  let stops = 0;
  const electron = {
    app: {
    getAppMetrics: () => []
  },
    screen: {
    getDisplayMatching: () => ({ id: 1, scaleFactor: 1 })
  },
    contentTracing: {
    getCategories: async () => ["cc"],
    startRecording: async () => abort.abort(),
    getTraceBufferUsage: async () => ({ percentage: 0.1, value: 10 }),
    stopRecording: async (path) => {
    stops += 1;
    if (failStop) throw new Error(messages.errorText("tooling.render_measure.unavailable", "synthetic stop"));
    writeFileSync(path, '{"traceEvents":[]}');
    return path;
  }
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
    assert.equal(JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8")).coverage.chromium, failStop ? "failed" : "captured-unverified");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

for (const failStart of [false, true]) test(`native failure preserves independent Chromium capture (startup failure: ${failStart})`, async (context) => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-native-coverage-test-"));
  const abort = new AbortController();
  const { electron, window, stops } = fixture(abort);
  let clock = 0n;
  const step = BigInt(CAPTURE.durationMs + CAPTURE.actionMs) * BigInt(CAPTURE.nanosecondsPerMillisecond);
  context.mock.method(process.hrtime, "bigint", () => (clock += step));
  electron.contentTracing.startRecording = async () => {};
  const failure = { message: "synthetic native startup failure" };
  const records = [
    { pid: 1, status: "no-samples", stderr: "" }
  ];
  const raw = { state: "captured-unverified", rawEtl: "gpu.etl" };
  let nativeStops = 0;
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
    assert.equal(status.state, "invalid-native-coverage");
    assert.equal(status.coverage.chromium, "captured-unverified");
    assert.equal(status.coverage.native, failStart ? "startup-failed" : "no-samples");
    assert.equal(status.coverage.rawNative, "captured-unverified");
    assert.equal(stops(), 1);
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
