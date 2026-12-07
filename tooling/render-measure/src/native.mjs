/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn, spawnSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { CAPTURE, NATIVE } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";

function probe(command, args) {
  const result = spawnSync(command, args, { encoding: "utf8", windowsHide: true, timeout: NATIVE.probeTimeoutMs });
  return { command, args, status: result.status, stdout: result.stdout, stderr: result.stderr, error: result.error ? diagnostic(result.error) : null };
}

export function nativeCapabilities() {
  if (process.platform === "win32") {
    const path = process.env[CAPTURE.presentMonEnvironment];
    return { presentMon: path && isAbsolute(path) && existsSync(path) ? probe(path, ["--help"]) : null, wpr: probe("wpr.exe", ["-profiles"]) };
  }
  if (process.platform === "darwin") return { xctrace: probe("xcrun", ["xctrace", "list", "templates"]) };
  return { perfetto: probe("perfetto", ["--version"]) };
}

export function qpcAnchor() {
  const beforeNs = process.hrtime.bigint().toString();
  const result = probe("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", "[Diagnostics.Stopwatch]::GetTimestamp(); [Diagnostics.Stopwatch]::Frequency"]);
  const afterNs = process.hrtime.bigint().toString();
  const values = result.stdout?.trim().split(/\s+/u) ?? [];
  const valid = result.status === 0 && values.length === 2 && values.every((value) => /^\d+$/u.test(value));
  return { beforeNs, afterNs, qpcTicks: valid ? values[0] : null, frequencyHz: valid ? values[1] : null, probe: result };
}

/** @param {string} directory @param {number[]} pids */
export function startNative(directory, pids) {
  const path = process.env[CAPTURE.presentMonEnvironment];
  if (process.platform !== "win32" || !path || !isAbsolute(path) || !existsSync(path)) return null;

  const output = join(directory, CAPTURE.native);
  mkdirSync(output, { recursive: true });
  const before = qpcAnchor();
  const captures = [...new Set(pids)].map((pid) => {
    const session = `ousia-${randomUUID()}`;
    const csv = join(output, `${pid}.csv`);
    const args = ["--process_id", String(pid), "--session_name", session, "--output_file", csv, "--qpc_time", "--no_track_input", "--no_console_stats", "--timed", String(NATIVE.maximumSeconds), "--terminate_after_timed"];
    const child = spawn(path, args, {
      windowsHide: true,
      stdio: ["ignore", "pipe", "pipe"]
    });
    const stdout = [], stderr = [];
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
        outcome = { code, signal };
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

  return async () => {
    const records = [];
    for (const capture of captures) {
      const stop = capture.outcome() ? null : probe(path, ["--session_name", capture.session, "--terminate_existing_session"]);
      const outcome = await Promise.race([capture.finished, delay(NATIVE.stopTimeoutMs, null, { ref: false })]);
      if (!outcome) capture.child.kill();
      writeFileSync(join(output, `${capture.pid}.stdout.txt`), Buffer.concat(capture.stdout));
      writeFileSync(join(output, `${capture.pid}.stderr.txt`), Buffer.concat(capture.stderr));
      const hasRows = existsSync(capture.csv) && readFileSync(capture.csv, "utf8").trim().split(/\r?\n/u).length > 1;
      records.push({ pid: capture.pid, args: capture.args, outcome, stop, hasRows, status: outcome?.code === 0 && hasRows ? "captured-unverified" : "missing-or-failed" });
    }
    const after = qpcAnchor();
    writeJson(output, CAPTURE.status, { provider: "PresentMon ETW-derived CSV", rawEtl: "not-collected", before, after, records, correspondence: "QPC anchors only; no Chromium frame identity asserted" });
    return records;
  };
}
