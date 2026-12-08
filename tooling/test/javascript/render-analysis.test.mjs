/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, rmSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";
import { readCompressedJson, writeCompressedJson } from "../../render-measure/src/storage.mjs";
import { statistics } from "../../render-measure/src/analysis/statistics.mjs";
import { analyzeTrace } from "../../render-measure/src/analysis/trace.mjs";
import { nativeSummary } from "../../render-measure/src/analysis/native.mjs";
import { parseCsv } from "../../render-measure/src/native/csv.mjs";
import { comparePixels } from "../../render-measure/src/analysis/pixels.mjs";
import { CAPTURE, DOM } from "../../render-measure/config/contract.mjs";
import { STORAGE } from "../../render-measure/config/storage.mjs";
import { ANALYSIS } from "../../render-measure/config/analysis.mjs";
import { AUTOMATION } from "../../render-measure/config/automation.mjs";
import { analyzeSession } from "../../render-measure/src/analysis/session.mjs";
import { decodePng } from "../../png-to-svg/src/png-decoder.mjs";

test("type 7 quantiles and missing values", () => {
  const result = statistics([1, 2, 3, 4, NaN]);
  assert.equal(result.n, 4);
  assert.equal(result.missing, 1);
  assert.equal(result.mean, 2.5);
  assert.equal(result.median, 2.5);
  assert.equal(result.sampleStandardDeviation, Math.sqrt(5 / 3));
  assert.equal(result.percentiles["0.95"].value, 3.8499999999999996);
  assert.equal(result.percentiles["0.999"].tailCountSufficient, false);
  assert.equal(statistics([NaN]).mean, null);
  assert.equal(statistics([3]).sampleStandardDeviation, null);
});

test("trace clock bracket and complete durations", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-analysis-test-"));
  try {
    const start = `${DOM.clockPrefix}-start`, end = `${DOM.clockPrefix}-end`;
    const timing = (name, ts) => ({ name, ts, cat: "blink.user_timing", ph: "R", pid: 1, tid: 2 });
    const event = (name, ph, ts, extra = {}) => ({ name, ph, ts, pid: 1, tid: 2, cat: "cc", ...extra });
    const anchors = [
      {
        marker: start,
        beforeNs: "1000000",
        afterNs: "1002000",
        renderer: { nowMs: 1, timeOriginMs: 0 }
      },
      {
        marker: end,
        beforeNs: "6000000",
        afterNs: "6002000",
        renderer: { nowMs: 6, timeOriginMs: 0 }
      }
    ];
    const events = [timing(start, 500), event("Layout", "X", 800, {
      dur: 1000,
      args: {
        data: { frame_token: 31 }
      }
    }), event("Raster", "B", 2000), event("Raster", "E", 3500), event("Layout", "X", 5000, { dur: 1000 }), timing(end, 5500), event("Layout", "X", 5600, { dur: 1000 }), event("Present", "E", 6000)];
    const result = analyzeTrace({ traceEvents: events }, anchors);
    assert.deepEqual(result.clock.intervalUs, [500, 5500]);
    assert.deepEqual(result.clock.constantOffsetIntersectionUs, [500, 502]);
    assert.equal(result.durations.find((item) => item.name === "Layout").statistics.mean, 1);
    assert.equal(result.durations.find((item) => item.name === "Raster").statistics.mean, 1.5);
    assert.equal(result.integrity.unmatchedEnds, 1);
    assert.equal(analyzeTrace({
      traceEvents: [
        {
          name: "other",
          cat: "other",
          ph: "I",
          args: {
            data: { frame_token: 31 }
          }
        }
      ]
    }, []).selectedEvents, 1);
    assert.equal(analyzeTrace({ traceEvents: events }, []).clock.intervalUs, null);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("native CSV preserves quoted values", () => {
  assert.deepEqual(parseCsv('A,B\r\n"a,b","a""b"\r\n'), {
    rows: [
      ["A", "B"],
      ["a,b", 'a"b']
    ],
    unterminatedQuote: false
  });
  assert.equal(parseCsv('"a').unterminatedQuote, true);
});

test("exact RGBA differences with independent pixel fixtures", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-pixel-test-"));
  try {
    const baseline = join(directory, "baseline"), candidate = join(directory, "candidate");
    mkdirSync(baseline);
    mkdirSync(candidate);
    const source = ["iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGNkZGL+z8LCwgAABVkBE0zeW5kAAAAASUVORK5CYII=", "iVBORw0KGgoAAAANSUhEUgAAAAIAAAABCAYAAAD0In+KAAAAEUlEQVR4nGNkZGL+z8bE8h8ABloCEsFnZOwAAAAASUVORK5CYII="];
    for (const [index, target] of [baseline, candidate].entries()) writeFileSync(join(target, CAPTURE.screenshot), Buffer.from(source[index], "base64"));
    const result = comparePixels(baseline, candidate);
    assert.equal(result.changed, 1);
    assert.equal(result.fraction, 0.5);
    assert.deepEqual(result.maxAbsoluteRgba, [2, 2, 0, 1]);
    assert.deepEqual(result.boundingRectanglePx, { x: 1, y: 0, width: 1, height: 1 });
    assert.deepEqual([...decodePng(readFileSync(join(candidate, ANALYSIS.difference))).pixels], [0, 0, 0, 255, 2, 2, 1, 255]);
    assert.equal(result.verifiedSameFrame, false);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("session analysis identifies missing execution and preserves trace data separately", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-session-test-"));
  try {
    const run = join(directory, "1-native-resize");
    mkdirSync(run);
    writeFileSync(join(directory, CAPTURE.manifest), JSON.stringify({ contract: CAPTURE.version, product: "0.1.1-rc.6.1" }));
    writeFileSync(join(directory, AUTOMATION.plan), JSON.stringify({
      entries: [
        { index: 1, name: "native-resize" },
        { index: 2, name: "scroll" }
      ]
    }));
    writeFileSync(join(run, CAPTURE.status), JSON.stringify({
      name: "native-resize",
      condition: "theme-right",
      automation: { edge: "right" },
      state: "captured-unverified"
    }));
    writeFileSync(join(run, CAPTURE.observations), JSON.stringify({
      measurementStartNs: "100",
      measurementEndNs: "200",
      main: []
    }));
    writeCompressedJson(join(run, CAPTURE.trace), {
      traceEvents: []
    });
    const result = analyzeSession(directory);
    assert.equal(result.scenarios[0].activity.state, "insufficient-activity");
    assert.equal(result.scenarios[0].trace.analysisFile, `${ANALYSIS.traceAnalysis}${STORAGE.compressedSuffix}`);
    assert.deepEqual(readCompressedJson(join(run, ANALYSIS.traceAnalysis)).inventory, []);
    assert.deepEqual(result.unexecuted, [
      { index: 2, name: "scroll" }
    ]);
    assert.equal(result.captureContract, CAPTURE.version);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("native analysis retains empty and failed capture status", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-native-summary-test-"));
  try {
    const output = join(directory, CAPTURE.native);
    mkdirSync(output);
    const header = "Application,ProcessID,SwapChainAddress,CPUStartQPC,DisplayLatency";
    const path = join(output, "42.csv");
    writeFileSync(path, header);
    const save = (status) => writeFileSync(join(output, CAPTURE.status), JSON.stringify({
      records: [
        { pid: 42, status }
      ]
    }));
    save("no-samples");
    assert.equal(nativeSummary(directory, null).state, "no-samples");
    writeFileSync(path, `${header}\r\nelectron.exe,42,0x12,1234,8.5`);
    save("failed-or-incomplete");
    assert.equal(nativeSummary(directory, null).state, "failed-or-incomplete");
    save("captured-unverified");
    assert.equal(nativeSummary(directory, null).state, "captured-unverified");
    writeFileSync(join(output, CAPTURE.status), JSON.stringify({
      records: [
        { pid: 42, status: "captured-unverified" },
        { pid: 43, status: "failed-or-incomplete" }
      ]
    }));
    assert.equal(nativeSummary(directory, null).state, "partial-capture");
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("session analysis rejects superseded contracts before writing results", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-session-contract-test-"));
  try {
    writeFileSync(join(directory, CAPTURE.manifest), JSON.stringify({ contract: CAPTURE.version - 1 }));
    assert.throws(() => analyzeSession(directory));
    assert.throws(() => readFileSync(join(directory, CAPTURE.summary)));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("uncompressed trace files are not accepted as current capture data", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-session-format-test-"));
  try {
    const path = join(directory, CAPTURE.trace);
    writeFileSync(path, JSON.stringify({
      traceEvents: []
    }));
    assert.equal(readCompressedJson(path), null);
    assert.throws(() => analyzeTrace([], []));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
