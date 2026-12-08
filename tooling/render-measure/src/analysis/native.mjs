/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CAPTURE } from "../../config/contract.mjs";
import { PRESENTMON } from "../../config/presentmon.mjs";
import { ANALYSIS } from "../../config/analysis.mjs";
import { statistics } from "./statistics.mjs";
import { parseCsv, inspectPresentMonCsv } from "../native/csv.mjs";

function qpcRange(status, observations) {
  const anchors = [status?.before, status?.after];
  if (!observations?.measurementStartNs || !observations?.measurementEndNs || anchors.some((anchor) => !anchor?.qpcTicks || !anchor?.frequencyHz) || anchors[0].frequencyHz !== anchors[1].frequencyHz) return null;
  const frequency = BigInt(anchors[0].frequencyHz);
  const nsPerSecond = BigInt(CAPTURE.nanosecondsPerMillisecond) * BigInt(CAPTURE.millisecondsPerSecond);
  const bounds = anchors.map((anchor) => {
    const ticksNs = BigInt(anchor.qpcTicks) * nsPerSecond / frequency;
    return [BigInt(anchor.beforeNs) - ticksNs - 1n, BigInt(anchor.afterNs) - ticksNs + 1n];
  });
  const lower = bounds[0][0] > bounds[1][0] ? bounds[0][0] : bounds[1][0];
  const upper = bounds[0][1] < bounds[1][1] ? bounds[0][1] : bounds[1][1];
  if (lower > upper) return null;
  return { frequency, nsPerSecond, lower, upper, start: BigInt(observations.measurementStartNs), end: BigInt(observations.measurementEndNs) };
}

function alignedMetrics(entries, header, range) {
  if (!range || !header.includes(PRESENTMON.csvColumns.qpc)) return null;
  const selected = entries.filter((entry) => {
    if (!/^\d+$/u.test(entry[PRESENTMON.csvColumns.qpc])) return false;
    const ns = BigInt(entry[PRESENTMON.csvColumns.qpc]) * range.nsPerSecond / range.frequency;
    return ns + range.lower >= range.start && ns + range.upper <= range.end;
  });
  return { count: selected.length, excludedOrUncertain: entries.length - selected.length, metricsMs: metrics(selected, header) };
}

function metrics(entries, header) {
  return Object.fromEntries(ANALYSIS.nativeMetrics.filter((metric) => header.includes(metric)).map((metric) => [metric, statistics(entries.map((entry) => entry[metric]?.trim() && Number(entry[metric]) >= 0 ? Number(entry[metric]) : NaN))]));
}

export function nativeSummary(directory, observations) {
  const native = join(directory, CAPTURE.native);
  if (!existsSync(native)) return { state: "missing" };
  const captures = [];
  const statusPath = join(native, CAPTURE.status);
  const captureStatus = existsSync(statusPath) ? JSON.parse(readFileSync(statusPath, "utf8")) : null;
  const range = qpcRange(captureStatus, observations);
  for (const file of readdirSync(native).filter((name) => name.endsWith(PRESENTMON.csvSuffix))) {
    const text = readFileSync(join(native, file), "utf8");
    const pid = Number(file.slice(0, -PRESENTMON.csvSuffix.length));
    const record = captureStatus?.records?.find((item) => item.pid === pid);
    const validation = inspectPresentMonCsv(text, pid);
    const { rows, unterminatedQuote } = parseCsv(text.replace(/^\uFEFF/u, ""));
    const [
      header = [],
      ...data
    ] = rows;
    const chains = new Map();
    let malformed = 0;
    for (const row of data) {
      if (row.length !== header.length) {
        malformed += 1;
        continue;
      }
      const entry = Object.fromEntries(header.map((name, index) => [name, row[index]]));
      const key = JSON.stringify([entry[PRESENTMON.csvColumns.pid] ?? null, entry[PRESENTMON.csvColumns.swapChain] ?? null]);
      if (!chains.has(key)) chains.set(key, []);
      chains.get(key).push(entry);
    }
    captures.push({ file, header, rowCount: data.length, malformed, unterminatedQuote, validation, recordStatus: record?.status ?? null, groups: [...chains].map(([key, entries]) => ({ identity: JSON.parse(key), rowCount: entries.length, metricsMs: metrics(entries, header), aligned: alignedMetrics(entries, header, range) })) });
  }
  const valid = captures.some((capture) => capture.recordStatus === "captured-unverified" && capture.validation.state === "samples");
  const allValid = captureStatus?.records?.every((record) => record.status === "no-samples" || captures.some((capture) => capture.file === `${record.pid}${PRESENTMON.csvSuffix}` && capture.recordStatus === "captured-unverified" && capture.validation.state === "samples"));
  const state = valid ? allValid ? "captured-unverified" : "partial-capture" : captureStatus?.records?.length ? captureStatus.records.every(({ status }) => status === "no-samples") ? "no-samples" : "failed-or-incomplete" : captures.length ? "unverified-csv" : "missing";
  return { state, captureStatus, scope: "whole native capture plus conservative CPUStartQPC-aligned subset when available", clockOffsetNs: range ? [range.lower.toString(), range.upper.toString()] : null, captures, frameCorrespondence: null };
}
