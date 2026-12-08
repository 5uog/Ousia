/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, openSync, writeSync } from "node:fs";
import { ANALYSIS } from "../../config/analysis.mjs";
import { CAPTURE, DOM } from "../../config/contract.mjs";
import { statistics } from "./statistics.mjs";
import messages from "../../../messages/src/catalog.cjs";

function traceClock(events, anchors) {
  const markers = (anchors ?? []).filter(Boolean).map((anchor) => {
    const matches = [...new Set(events.filter((event) => event.name === anchor.marker && String(event.cat).split(",").includes("blink.user_timing") && Number.isFinite(event.ts)).map((event) => event.ts))];
    if (matches.length !== 1 || !anchor.renderer) return { marker: anchor.marker, state: "missing-or-ambiguous", traceTimestampsUs: matches };
    const mainBeforeUs = Number(BigInt(anchor.beforeNs)) / CAPTURE.traceMicrosecondsPerMillisecond;
    const mainAfterUs = Number(BigInt(anchor.afterNs)) / CAPTURE.traceMicrosecondsPerMillisecond;
    return {
      marker: anchor.marker,
      state: "bracketed",
      traceUs: matches[0],
      mainMinusTraceUs: [mainBeforeUs - matches[0], mainAfterUs - matches[0]],
      roundTripUs: mainAfterUs - mainBeforeUs,
      rendererNowMs: anchor.renderer.nowMs,
      rendererTimeOriginMs: anchor.renderer.timeOriginMs
    };
  });
  const start = markers.find(({ marker }) => marker === `${DOM.clockPrefix}-start`);
  const end = markers.find(({ marker }) => marker === `${DOM.clockPrefix}-end`);
  const valid = start?.state === "bracketed" && end?.state === "bracketed" && start.traceUs < end.traceUs;
  const offset = valid ? [Math.max(start.mainMinusTraceUs[0], end.mainMinusTraceUs[0]), Math.min(start.mainMinusTraceUs[1], end.mainMinusTraceUs[1])] : null;
  return { markers, intervalUs: valid ? [start.traceUs, end.traceUs] : null, constantOffsetIntersectionUs: offset && offset[0] <= offset[1] ? offset : null, clockModel: "marker brackets; no assumed same-frame correspondence" };
}

function identifiers(args, path = []) {
  if (!args || typeof args !== "object") return [];
  const found = [];
  for (const [key, value] of Object.entries(args)) {
    const next = [...path, key];
    if (ANALYSIS.identifierPattern.test(key)) found.push({ path: next, value });
    else if (value && typeof value === "object") found.push(...identifiers(value, next));
  }
  return found;
}

function addDuration(groups, event, durationUs) {
  const key = JSON.stringify([event.cat, event.name, event.pid, event.tid]);
  if (!groups.has(key)) groups.set(key, {
    category: event.cat,
    name: event.name,
    pid: event.pid,
    tid: event.tid,
    values: []
  });
  groups.get(key).values.push(durationUs / CAPTURE.traceMicrosecondsPerMillisecond);
}

/** @param {any} document @param {any[]} anchors @param {string | null} historyPath */
export function analyzeTrace(document, anchors, historyPath) {
  const events = Array.isArray(document) ? document : document?.traceEvents;
  if (!Array.isArray(events)) throw new Error(messages.errorText("tooling.render_measure.invalid", "traceEvents"));

  const clock = traceClock(events, anchors);
  const range = clock.intervalUs;
  const inRange = (event, duration = 0) => Number.isFinite(event.ts) && (!range || (event.ts >= range[0] && event.ts + duration <= range[1]));
  const roles = {
    processes: {},
    threads: {}
  };
  const inventory = new Map(), groups = new Map(), stacks = new Map(), flows = new Map();
  let unmatchedEnds = 0, invalidDurations = 0, selectedEvents = 0;
  const fd = historyPath ? openSync(historyPath, "w") : null;
  try {
    for (const event of events) {
      if (!event || typeof event !== "object") continue;
      const inventoryKey = JSON.stringify([event.cat, event.name, event.ph]);
      inventory.set(inventoryKey, (inventory.get(inventoryKey) ?? 0) + 1);
      const thread = JSON.stringify([event.pid, event.tid]);
      if (event.ph === "M" && typeof event.args?.name === "string") {
        if (event.name === "process_name") roles.processes[String(event.pid)] = event.args.name;
        if (event.name === "thread_name") roles.threads[thread] = event.args.name;
      }
      if (event.ph === "X") {
        if (Number.isFinite(event.dur) && event.dur >= 0) {
          if (inRange(event, event.dur)) addDuration(groups, event, event.dur);
        } else invalidDurations += 1;
      } else if (event.ph === "B") {
        if (!stacks.has(thread)) stacks.set(thread, []);
        stacks.get(thread).push(event);
      } else if (event.ph === "E") {
        const begin = stacks.get(thread)?.pop();
        if (!begin || (event.name && event.name !== begin.name) || (event.cat && event.cat !== begin.cat)) unmatchedEnds += 1;
        else if (Number.isFinite(event.ts) && Number.isFinite(begin.ts) && event.ts >= begin.ts) {
          if (inRange(begin, event.ts - begin.ts)) addDuration(groups, begin, event.ts - begin.ts);
        } else invalidDurations += 1;
      }
      const ids = identifiers(event.args);
      if (ANALYSIS.framePattern.test(String(event.name)) || ANALYSIS.framePattern.test(String(event.cat)) || ids.length || ["s", "t", "f"].includes(event.ph)) {
        if (fd !== null) writeSync(fd, `${JSON.stringify({ event, identifiers: ids })}\n`);
        selectedEvents += 1;
      }
      if (["s", "t", "f"].includes(event.ph) && (event.id !== undefined || event.id2 !== undefined)) {
        const scope = event.id2?.local !== undefined ? ["local", event.pid, event.id2.local] : event.id2?.global !== undefined ? ["global", event.id2.global] : ["legacy", event.pid, event.id];
        const key = JSON.stringify([event.cat, event.scope ?? null, scope]);
        if (!flows.has(key)) flows.set(key, []);
        flows.get(key).push({ phase: event.ph, name: event.name, pid: event.pid, tid: event.tid, tsUs: event.ts });
      }
    }
  } finally {
    if (fd !== null) closeSync(fd);
  }
  const unmatchedBegins = [...stacks.values()].reduce((sum, stack) => sum + stack.length, 0);
  const dataLoss = document?.metadata?.dataLossOccurred ?? document?.dataLossOccurred ?? null;
  return {
    unit: "ms",
    roles,
    clock,
    totalEvents: events.length,
    selectedEvents,
    inventory: [...inventory].map(([key, count]) => ({ key: JSON.parse(key), count })),
    durationScope: range ? "marker-delimited complete events" : "whole trace; not comparable",
    durations: [...groups.values()].map(({ values, ...group }) => ({ ...group, statistics: statistics(values) })),
    explicitFlowCandidates: [...flows].map(([key, events]) => ({ identity: JSON.parse(key), events })),
    integrity: { dataLoss, unmatchedBegins, unmatchedEnds, invalidDurations },
    coverage: { compositorFrameAssociation: "requires validation of event-specific identity namespace", gpuAllocation: "raw candidate events only; no CSS-derived allocation estimate", nativePresentation: "not inferred from Chromium or renderer completion", react: "inspect actual event inventory; no inferred render counts" }
  };
}
