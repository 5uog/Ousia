/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { BUILD_PROCESS_POLICY } from "../../build/config/process.mjs";
import { CAPTURE, NATIVE } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";
import { WINDOWS_ETW } from "../config/windows-etw.mjs";
import { PRESENTMON } from "../config/presentmon.mjs";
import { probe } from "./native/probe.mjs";
import { classifyPresentMonRecord } from "./native/coverage.mjs";
import { inspectPresentMonCsv } from "./native/csv.mjs";
import { STORAGE } from "../config/storage.mjs";
import { boundedBuffer } from "./storage.mjs";
import messages from "../../messages/src/catalog.cjs";

export function nativeCapabilities(presentMon = null) {
  if (process.platform === "win32") return {
    presentMon,
    etw: { provider: WINDOWS_ETW.provider, maximumBytes: WINDOWS_ETW.maximumBytes, providers: WINDOWS_ETW.providers }
  };
  if (process.platform === "darwin") return { xctrace: probe("xcrun", ["xctrace", "list", "templates"]) };
  return { perfetto: probe("perfetto", ["--version"]) };
}

export function qpcAnchor() {
  const beforeNs = process.hrtime.bigint().toString();
  const result = probe(BUILD_PROCESS_POLICY.command, [...BUILD_PROCESS_POLICY.args, PRESENTMON.qpcProbe]);
  const afterNs = process.hrtime.bigint().toString();
  const values = result.stdout?.trim().split(/\s+/u) ?? [];
  const valid = result.status === 0 && values.length === 2 && values.every((value) => /^\d+$/u.test(value));
  return { beforeNs, afterNs, qpcTicks: valid ? values[0] : null, frequencyHz: valid ? values[1] : null, probe: result };
}

/** @param {string} directory @param {number[]} pids @param {string | null} [path] */
export async function startNative(directory, pids, path = null) {
  if (process.platform !== "win32" || !path) return null;
  if (!isAbsolute(path) || !existsSync(path)) throw new Error(messages.errorText("tooling.render_measure.presentmon_invalid", path));
  const flags = PRESENTMON.flags;

  const output = join(directory, CAPTURE.native);
  mkdirSync(output, { recursive: true });
  const before = qpcAnchor();
  const captures = [...new Set(pids)].map((pid) => {
    const session = `${PRESENTMON.sessionPrefix}${randomUUID()}`;
    const csv = join(output, `${pid}${PRESENTMON.csvSuffix}`);
    const args = [flags.processId, String(pid), flags.sessionName, session, flags.outputStdout, flags.qpcTime, flags.noTrackInput, flags.noConsoleStats, flags.timed, String(NATIVE.maximumSeconds), flags.terminateAfterTimed];
    const child = spawn(path, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdout = boundedBuffer(STORAGE.nativeCsvBytes), stderr = boundedBuffer(STORAGE.logBytes);
    child.stdout.on("data", (chunk) => stdout.push(chunk));
    child.stderr.on("data", (chunk) => stderr.push(chunk));
    /** @type {{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic> } | null} */
    let outcome = null;
    /** @type {Promise<NonNullable<typeof outcome>>} */
    const finished = new Promise((resolve) => {
      child.once("error", (error) => {
        outcome = { error: diagnostic(error) };
        resolve(outcome);
      });
      child.once("close", (code, signal) => {
        outcome ??= { code, signal };
        resolve(outcome);
      });
    });
    return {
      pid,
      session,
      csv,
      args,
      child,
      stdout,
      stderr,
      finished,
      outcome: () => outcome
    };
  });

  const stopCapture = async () => {
    // Request termination for every owned trace before waiting for individual consumers.
    const stops = captures.map((capture) => ({ capture, early: capture.outcome() !== null, stop: capture.outcome() ? null : probe(path, [flags.sessionName, capture.session, flags.terminateExistingSession]) }));
    const records = [];
    for (const { capture, early, stop } of stops) {
      let outcome = await Promise.race([capture.finished, delay(NATIVE.stopTimeoutMs, null, { ref: false })]);
      const timedOut = !outcome;
      if (timedOut) {
        capture.child.kill();
        outcome = await Promise.race([capture.finished, delay(NATIVE.stopTimeoutMs, null, { ref: false })]);
      }
      const stdout = capture.stdout.bytes(), stderr = capture.stderr.bytes();
      if (stdout.length) writeFileSync(capture.csv, stdout);
      writeFileSync(join(output, `${capture.pid}${PRESENTMON.stderrSuffix}`), stderr);
      const csvExists = stdout.length > 0;
      let csv, csvError;
      try {
        csv = inspectPresentMonCsv(csvExists ? stdout.toString("utf8") : null, capture.pid);
        if (capture.stdout.limited) throw new Error(messages.errorText("tooling.render_measure.storage_budget", capture.csv));
      } catch (error) {
        csvError = diagnostic(error);
      }
      const record = { pid: capture.pid, args: capture.args, outcome, stop, early, timedOut, csvExists, csv, csvError, hasRows: csv?.state === "samples", stdoutBytes: stdout.length, stdoutLimited: capture.stdout.limited, stderrLimited: capture.stderr.limited, stderr: stderr.toString("utf8") };
      records.push({ ...record, status: classifyPresentMonRecord(record) });
    }
    const after = qpcAnchor();
    writeJson(output, CAPTURE.status, { provider: "PresentMon ETW-derived CSV", rawEtl: "not-collected", before, after, records, correspondence: "QPC anchors only; no Chromium frame identity asserted" });
    return records;
  };
  await delay(CAPTURE.sampleMs);
  if (captures.some((capture) => capture.outcome() !== null)) {
    const records = await stopCapture();
    throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ provider: "PresentMon", records })));
  }
  return stopCapture;
}
