/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { linuxTraceConfig } from "../../render-measure/src/native/raw-commands.mjs";
import { inspectPresentMonCsv } from "../../render-measure/src/native/csv.mjs";
import { classifyPresentMonRecord, resolveNativeCoverage } from "../../render-measure/src/native/coverage.mjs";

test("disabled raw native coverage is not counted as a successful capture", () => {
  const initial = { native: "started", rawNative: "disabled-storage-safety" };
  const result = resolveNativeCoverage(initial, {
    records: [
    { status: "captured-unverified" }
  ],
    raw: { state: "disabled-storage-safety" },
    reason: "scenario-finished"
  }, true);
  assert.equal(result.native, "captured-unverified");
  assert.equal(result.rawNative, "disabled-storage-safety");
  assert.equal(result.complete, false);
});

test("Perfetto configuration uses advertised GPU and DRM events only", () => {
  const result = linuxTraceConfig("sched:sched_switch\ndrm:drm_vblank_event\ndma_fence:dma_fence_signaled\ndrm:drm_vblank_event\n");
  assert.deepEqual(result.events, ["dma_fence/dma_fence_signaled", "drm/drm_vblank_event"]);
  assert.ok(result.config.includes('ftrace_events: "drm/drm_vblank_event"'));
  assert.ok(!result.config.includes("sched_switch"));
  assert.equal(linuxTraceConfig("sched:sched_switch"), null);
});

test("PresentMon record distinguishes absent samples, bad CSV and process failure", () => {
  const header = "Application,ProcessID,SwapChainAddress,CPUStartQPC,DisplayLatency";
  const sample = "electron.exe,42,0x12,1234,8.5";
  const stopped = {
    outcome: { code: 0, signal: null },
    stop: { status: 0 },
    early: false,
    timedOut: false
  };
  const csv = inspectPresentMonCsv(`${header}\r\n${sample}\r\n`, 42);
  assert.equal(csv.state, "samples");
  assert.equal(csv.validRows, 1);
  assert.equal(inspectPresentMonCsv(header, 42).state, "no-samples");
  assert.equal(inspectPresentMonCsv(null, 42).state, "no-samples");
  assert.equal(inspectPresentMonCsv(`${header}\r\n${sample}`, 43).state, "invalid-csv");
  assert.equal(inspectPresentMonCsv(`${header}\r\n${sample},extra`, 42).state, "invalid-csv");
  assert.equal(classifyPresentMonRecord({ ...stopped, csv, hasRows: true }), "captured-unverified");
  assert.equal(classifyPresentMonRecord({ ...stopped, hasRows: false }), "no-samples");
  assert.equal(classifyPresentMonRecord({
    ...stopped,
    csv: { state: "invalid-csv" },
    hasRows: false
  }), "failed-or-incomplete");
  assert.equal(classifyPresentMonRecord({
    ...stopped,
    outcome: { code: 6 },
    hasRows: false
  }), "failed-or-incomplete");
  assert.equal(classifyPresentMonRecord({ ...stopped, early: true, hasRows: true }), "failed-or-incomplete");
  assert.equal(classifyPresentMonRecord({
    ...stopped,
    stop: { status: 7 },
    hasRows: true
  }), "failed-or-incomplete");
});

test("native coverage preserves successful raw ETL and missing PresentMon independently", () => {
  const initial = { native: "started", rawNative: "started" };
  const raw = { state: "captured-unverified", rawEtl: "gpu.etl" };
  const records = [
    { pid: 1, status: "no-samples", stderr: "" }
  ];
  const missing = resolveNativeCoverage(initial, { records, raw, reason: "scenario-finished" }, true);
  assert.equal(missing.native, "no-samples");
  assert.equal(missing.rawNative, "captured-unverified");
  assert.equal(missing.complete, false);
  assert.deepEqual(missing.records, records);
  assert.deepEqual(missing.raw, raw);
  const failure = { message: "ETW startup failure" };
  const started = resolveNativeCoverage({ ...initial, native: "startup-failed" }, { raw, presentMonError: failure, reason: "scenario-finished" }, true);
  assert.equal(started.native, "startup-failed");
  assert.deepEqual(started.presentMonError, failure);
  assert.equal(started.rawNative, "captured-unverified");
  const good = { pid: 2, status: "captured-unverified" };
  assert.equal(resolveNativeCoverage(initial, {
    records: [...records, good],
    raw,
    reason: "scenario-finished"
  }, true).complete, true);
  assert.equal(resolveNativeCoverage(initial, {
    records: [
    good,
    { pid: 1, status: "failed-or-incomplete" }
  ],
    raw,
    reason: "scenario-finished"
  }, true).native, "partial-capture");
  assert.equal(resolveNativeCoverage(initial, {
    records: [good],
    rawError: failure,
    reason: "scenario-finished"
  }, true).complete, false);
  assert.equal(resolveNativeCoverage(initial, null, true).complete, false);
});
