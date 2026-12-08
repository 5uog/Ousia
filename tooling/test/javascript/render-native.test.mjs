/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { existsSync, mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { createHash } from "node:crypto";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { WINDOWS_ETW } from "../../render-measure/config/windows-etw.mjs";
import { CAPTURE } from "../../render-measure/config/contract.mjs";
import { STORAGE } from "../../render-measure/config/storage.mjs";
import { RAW_NATIVE } from "../../render-measure/config/native-raw.mjs";
import { compressWindowsEtw, startWindowsEtw } from "../../render-measure/src/native/windows-etw.mjs";
import { stamp } from "../../render-measure/src/native/command-log.mjs";
import { linuxTraceConfig } from "../../render-measure/src/native/raw-commands.mjs";
import { inspectPresentMonCsv } from "../../render-measure/src/native/csv.mjs";
import { classifyPresentMonRecord, resolveNativeCoverage } from "../../render-measure/src/native/coverage.mjs";

test("incomplete raw native coverage is not counted as a successful capture", () => {
  const initial = { native: "started", rawNative: "failed-or-partial" };
  const result = resolveNativeCoverage(initial, {
    records: [
      { status: "captured-unverified" }
    ],
    raw: { state: "failed-or-partial" },
    reason: "scenario-finished"
  }, true);
  assert.equal(result.native, "captured-unverified");
  assert.equal(result.rawNative, "failed-or-partial");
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

test("Windows ETW uses a bounded sequential file and confirms owned session removal", () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-etw-test-"));
  try {
    const calls = [];
    const run = (path, label, command, args) => {
      calls.push({ label, args });
      if (label === WINDOWS_ETW.logs.start) writeFileSync(join(path, WINDOWS_ETW.output), "test ETL");
      if (label === WINDOWS_ETW.logs.afterStop) writeFileSync(join(path, `${label}${RAW_NATIVE.stdoutSuffix}`), "unrelated session");
      return { command, args, before: stamp(), after: stamp(), status: 0, signal: null, error: null };
    };
    const stop = startWindowsEtw(directory, join(directory, WINDOWS_ETW.command), run);
    const result = stop();
    assert.equal(result.state, "captured-unverified");
    assert.equal(result.cleanupConfirmed, true);
    const args = calls[0].args;
    assert.equal(args[args.indexOf(WINDOWS_ETW.flags.maximum) + 1], String(WINDOWS_ETW.maximumMiB));
    assert.equal(args[args.indexOf(WINDOWS_ETW.flags.format) + 1], WINDOWS_ETW.format);
    assert.equal(args[args.indexOf(WINDOWS_ETW.flags.output) + 1], join(directory, WINDOWS_ETW.output));
    assert.deepEqual(calls.map(({ label }) => label), Object.values(WINDOWS_ETW.logs));
    assert.ok(WINDOWS_ETW.providers.every(({ keywordMask }) => keywordMask !== "0x0"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("Windows ETW rejects exhausted file limits, failed stop, and an unconfirmed cleanup", () => {
  for (const failure of ["limit", "stop", "query", "running", "startup"]) {
    const directory = mkdtempSync(join(tmpdir(), "ousia-etw-test-"));
    let stopped = false, instance;
    try {
      const run = (path, label, command, args) => {
        if (label === WINDOWS_ETW.logs.start) {
          instance = args[2];
          const output = join(path, WINDOWS_ETW.output);
          writeFileSync(output, "test ETL");
          if (failure === "limit") truncateSync(output, WINDOWS_ETW.maximumBytes);
        }
        if (label === WINDOWS_ETW.logs.stop) stopped = true;
        if (label === WINDOWS_ETW.logs.afterStop) writeFileSync(join(path, `${label}${RAW_NATIVE.stdoutSuffix}`), failure === "running" ? instance : "unrelated session");
        const failed = (failure === "startup" && label === WINDOWS_ETW.logs.start) || (failure === "stop" && label === WINDOWS_ETW.logs.stop) || (failure === "query" && label === WINDOWS_ETW.logs.afterStop);
        return { command, args, before: stamp(), after: stamp(), status: failed ? 1 : 0, signal: null, error: null };
      };
      if (failure === "startup") assert.throws(() => startWindowsEtw(directory, join(directory, WINDOWS_ETW.command), run));
      else assert.equal(startWindowsEtw(directory, join(directory, WINDOWS_ETW.command), run)().state, "failed-or-partial");
      assert.equal(stopped, true);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});

test("Windows ETW compression preserves complete and incomplete raw bytes and never overwrites another file", () => {
  for (const failure of [false, true]) {
    const directory = mkdtempSync(join(tmpdir(), "ousia-etw-test-"));
    try {
      const original = Buffer.alloc(1024 * 1024, 42);
      const run = (path, label, command, args) => {
        if (label === WINDOWS_ETW.logs.start) writeFileSync(join(path, WINDOWS_ETW.output), original);
        if (label === WINDOWS_ETW.logs.afterStop) writeFileSync(join(path, `${label}${RAW_NATIVE.stdoutSuffix}`), "unrelated session");
        return { command, args, before: stamp(), after: stamp(), status: failure && label === WINDOWS_ETW.logs.beforeStop ? 1 : 0, signal: null, error: null };
      };
      const result = startWindowsEtw(directory, join(directory, WINDOWS_ETW.command), run)();
      const source = join(directory, WINDOWS_ETW.output), target = `${source}${STORAGE.compressedSuffix}`;
      writeFileSync(target, "existing");
      assert.equal(compressWindowsEtw(directory, result).rawEtl, WINDOWS_ETW.output);
      assert.deepEqual(readFileSync(source), original);
      assert.equal(readFileSync(target, "utf8"), "existing");
      rmSync(target);

      const compressed = compressWindowsEtw(directory, result);
      assert.equal(compressed.state, failure ? "failed-or-partial" : "captured-unverified");
      assert.equal(compressed.integrity.activeBeforeStop, !failure);
      assert.equal(existsSync(source), false);
      assert.deepEqual(gunzipSync(readFileSync(target)), original);
      assert.equal(compressed.rawEtl, `${WINDOWS_ETW.output}${STORAGE.compressedSuffix}`);
      assert.equal(compressed.compression?.sha256, createHash("sha256").update(original).digest("hex"));
      assert.deepEqual(JSON.parse(readFileSync(join(directory, CAPTURE.status), "utf8")), compressed);
    } finally {
      rmSync(directory, { recursive: true, force: true });
    }
  }
});
