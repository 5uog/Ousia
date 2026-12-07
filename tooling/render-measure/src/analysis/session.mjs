/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { CAPTURE } from "../../config/contract.mjs";
import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { ANALYSIS } from "../../config/analysis.mjs";
import { diagnostic, writeJson } from "../files.mjs";
import { analyzeTrace } from "./trace.mjs";
import { nativeSummary } from "./native.mjs";
import { comparePixels } from "./pixels.mjs";
import messages from "../../../messages/src/catalog.cjs";

function read(directory, name) {
  const path = join(directory, name);
  return existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : null;
}

function attempt(operation) {
  try {
    return operation();
  } catch (error) {
    return { state: "failed", diagnostic: diagnostic(error) };
  }
}

function processMemory(observations) {
  if (!observations) return null;
  const series = observations.memory ?? [];
  const processes = new Map();
  for (const sample of series) for (const metric of sample.metrics ?? []) {
    const key = JSON.stringify([metric.pid, metric.type]);
    if (!processes.has(key)) processes.set(key, []);
    processes.get(key).push({ timeNs: sample.timeNs, memory: metric.memory ?? null });
  }
  return { samples: series.length, unit: "Electron ProcessMetric.memory in KiB; Main process.memoryUsage in bytes", processes: [...processes].map(([key, samples]) => ({ identity: JSON.parse(key), samples })), peakAllocationBytes: null, peakReason: "periodic samples are not allocation peaks or binary-copy counts" };
}

/** @param {string} directory */
export function analyzeSession(directory) {
  const manifest = read(directory, CAPTURE.manifest);
  if (!manifest || manifest.contract !== CAPTURE.version) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
  const scenarios = [];
  for (const entry of readdirSync(directory, { withFileTypes: true }).filter((entry) => entry.isDirectory() && /^\d+-/u.test(entry.name)).sort((left, right) => left.name.localeCompare(right.name, undefined, { numeric: true }))) {
    const path = join(directory, entry.name);
    const status = attempt(() => read(path, CAPTURE.status));
    const observations = attempt(() => read(path, CAPTURE.observations));
    const trace = existsSync(join(path, CAPTURE.trace)) ? attempt(() => analyzeTrace(read(path, CAPTURE.trace), observations?.clocks, join(path, ANALYSIS.traceHistory))) : null;
    const native = attempt(() => nativeSummary(path, observations));
    scenarios.push({ directory: entry.name, status, trace, native, memory: processMemory(observations), dimensions: observations ? { initial: observations.initial, final: observations.final, mainEvents: observations.main?.length ?? null, rendererEvents: observations.renderer?.samples?.length ?? null } : null, pixel: observations?.pixelCapture ?? null });
  }
  const rawDirectory = join(directory, RAW_NATIVE.directory);
  const rawNative = existsSync(rawDirectory) ? readdirSync(rawDirectory, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => ({ directory: entry.name, status: attempt(() => read(join(rawDirectory, entry.name), CAPTURE.status)) })) : [];
  const summary = { rawNative, analysisVersion: ANALYSIS.version, captureContract: manifest.contract, source: manifest.source, product: manifest.product, environment: attempt(() => read(directory, "environment.json")), sessionState: attempt(() => read(directory, CAPTURE.status)), processExit: attempt(() => read(directory, "process-exit.json")), scenarios, acceptance: "unverified; absence of a metric is not zero" };
  writeJson(directory, CAPTURE.summary, summary);
  return summary;
}

function condition(snapshot) {
  if (!snapshot?.renderer || !snapshot.window) return null;
  const { viewport, language, dataset, font, fontFamily, fontSize, themeVariables, fontStatus, backgroundEnabled, backgroundAsset, layers, workspace } = snapshot.renderer;
  const { boundsDip, contentBoundsDip, displayScale, zoomFactor, maximized, fullScreen } = snapshot.window;
  return { viewport, language, dataset, font, fontFamily, fontSize, themeVariables, fontStatus, backgroundEnabled, backgroundAsset, layers, scrollTop: workspace?.scrollTop, boundsDip, contentBoundsDip, displayScale, zoomFactor, maximized, fullScreen };
}

function hardware(environment) {
  if (!environment || environment.gpu?.status !== "captured") return null;
  return { versions: environment.versions, platform: environment.platform, arch: environment.arch, osRelease: environment.osRelease, osVersion: environment.osVersion, cpuModels: environment.cpu?.map(({ model }) => model), memoryBytes: environment.memoryBytes?.total, gpuDevice: environment.gpu.complete?.gpuDevice, gpuRenderer: environment.gpu.complete?.auxAttributes?.glRenderer, gpuFeatures: environment.gpu.features, displays: environment.displays, hardwareAcceleration: environment.hardwareAcceleration, measurement: environment.measurement };
}

function same(left, right) {
  return left != null && right != null && JSON.stringify(left) === JSON.stringify(right);
}

function metricIdentity(metric, trace) {
  const process = trace.roles?.processes?.[String(metric.pid)];
  const thread = trace.roles?.threads?.[JSON.stringify([metric.pid, metric.tid])];
  return process && thread ? JSON.stringify([metric.category, metric.name, process, thread]) : null;
}

function uniqueMetrics(trace) {
  const byIdentity = new Map();
  for (const metric of trace.durations ?? []) {
    const key = metricIdentity(metric, trace);
    if (key) byIdentity.set(key, byIdentity.has(key) ? null : metric.statistics);
  }
  return byIdentity;
}

function changes(before, after) {
  const output = {};
  for (const key of ["n", "mean", "median", "sampleStandardDeviation", "max"]) output[key] = { baseline: before[key], candidate: after[key], delta: Number.isFinite(before[key]) && Number.isFinite(after[key]) ? after[key] - before[key] : null };
  output.percentiles = Object.fromEntries(Object.entries(before.percentiles ?? {}).map(([key, value]) => {
    const candidate = after.percentiles?.[key];
    return [
      key,
      { baseline: value, candidate: candidate ?? null, delta: candidate && value.tailCountSufficient && candidate.tailCountSufficient ? candidate.value - value.value : null }
    ];
  }));
  return output;
}

/** @param {string} baselineDirectory @param {string} candidateDirectory */
export function compareSessions(baselineDirectory, candidateDirectory) {
  const baseline = analyzeSession(baselineDirectory), candidate = analyzeSession(candidateDirectory);
  const hardwareMatches = same(hardware(baseline.environment), hardware(candidate.environment));
  const unused = new Set(baseline.scenarios);
  const comparisons = [];
  for (const current of candidate.scenarios) {
    const matching = [...unused].find((previous) => previous.status?.name && previous.status.name === current.status?.name && previous.status.mode === current.status.mode && previous.status.condition === current.status.condition);
    if (!matching) {
      comparisons.push({ candidate: current.directory, state: "unmatched" });
      continue;
    }
    unused.delete(matching);
    const before = condition(matching.dimensions?.initial), after = condition(current.dimensions?.initial);
    const settingsMatch = same(before, after) && (!before.backgroundEnabled || Boolean(before.backgroundAsset?.sha256));
    const capturesValid = [matching, current].every((run) => run.status?.state === "captured-unverified" && run.status.coverage?.chromium === "captured-unverified" && run.trace?.clock?.constantOffsetIntersectionUs && run.trace.integrity?.dataLoss !== true && run.trace.integrity?.invalidDurations === 0);
    const categoriesMatch = same(matching.status?.categories?.included, current.status?.categories?.included);
    const comparable = hardwareMatches && settingsMatch && capturesValid && categoriesMatch;
    const metrics = [];
    if (comparable) {
      const previous = uniqueMetrics(matching.trace);
      for (const [key, metric] of uniqueMetrics(current.trace)) if (metric && previous.get(key)) metrics.push({ identity: JSON.parse(key), unit: "ms except n", changes: changes(previous.get(key), metric) });
    }
    const pixels = current.status?.name === "pixels" ? attempt(() => comparePixels(join(baselineDirectory, matching.directory), join(candidateDirectory, current.directory))) : null;
    comparisons.push({ baseline: matching.directory, candidate: current.directory, condition: current.status?.condition, hardwareMatches, settingsMatch, categoriesMatch, capturesValid, state: comparable ? "diagnostic-comparison" : "conditions-or-coverage-unverified", metrics, pixels, acceptance: "unverified" });
  }
  const result = { analysisVersion: ANALYSIS.version, baseline: baseline.source?.sha256, candidate: candidate.source?.sha256, hardwareMatches, unmatchedBaseline: [...unused].map(({ directory }) => directory), comparisons, acceptance: "unverified; no cross-scenario aggregation" };
  writeJson(candidateDirectory, ANALYSIS.comparison, result);
  return result;
}
