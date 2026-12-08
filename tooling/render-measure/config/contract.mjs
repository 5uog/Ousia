/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CAPTURE = Object.freeze({ version: 1, directory: "runtime-data/render-measure", application: "application", fixtures: "tooling/render-measure/assets", fixtureDirectory: "fixtures", profile: "profile", profileLogs: "logs", profileDownloads: "downloads", environmentFile: "environment.json", results: "results", manifest: "manifest.json", status: "status.json", trace: "chromium.json", observations: "observations.json", native: "native", screenshot: "capture.png", screenshotMetadata: "capture.json", summary: "summary.json", entry: "tooling/render-measure/scripts/record.mjs", stagedEntry: "measure-entry.mjs", execution: "execution", temporary: "temp", sessionPrefix: "session-", sessionNamePattern: /^session-[a-zA-Z0-9]{6}$/u, startupDiagnostics: "startup.json", childStdout: "application.stdout.txt", childStderr: "application.stderr.txt", processExit: "process-exit.json", executionEnvironment: "OUSIA_RENDER_MEASURE_EXECUTION", environment: "OUSIA_RENDER_MEASURE_SESSION", startupPollMs: 250, durationMs: 15000, sampleMs: 1000, actionMs: 100, resizeStepDip: 8, scrollStepCssPx: 40, traceBufferKb: 128 * 1024, detailedTraceBufferKb: 512 * 1024, bufferWarningFraction: 0.95, millisecondsPerSecond: 1000, nanosecondsPerMillisecond: 1000000, traceMicrosecondsPerMillisecond: 1000 });
export const SCENARIO = Object.freeze({ idle: "idle", scroll: "scroll", programmaticResize: "programmatic-resize", nativeResize: "native-resize", search: "search", pixels: "pixels" });
export const MODE = Object.freeze({ low: "low", detailed: "detailed" });
export const MODES = Object.freeze(Object.values(MODE));
export const SCENARIO_DIRECTORY_PATTERN = /^\d+-/u;
const MEMORY_TRACE_CATEGORY = "disabled-by-default-memory-infra";

export const TRACE_CATEGORIES = Object.freeze({
  low: ["benchmark", "cc", "viz", "gpu", "blink.user_timing", "devtools.timeline", "electron"],
  detailed: ["blink", "blink.style", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame", "disabled-by-default-devtools.timeline.invalidationTracking", "disabled-by-default-cc.debug", "disabled-by-default-cc.debug.picture", "disabled-by-default-viz.debug", "disabled-by-default-gpu.service", "disabled-by-default-gpu.device", MEMORY_TRACE_CATEGORY, "disabled-by-default-skia", "input", "latencyInfo"]
});
export const DOM = Object.freeze({
  workspace: ".workspace",
  sections: ".settings-section",
  sectionTitle: ".settings-section-title",
  sectionIds: "[id]",
  layerBefore: "::before",
  layerAfter: "::after",
  emptyBackground: "none",
  blobPrefix: "blob:",
  clockPrefix: "ousia-measure-clock",
  observer: "__ousiaRenderMeasure",
  themeVariables: ["--theme-background-brightness", "--theme-background-blur-radius", "--chrome-blur", "--settings-section-blur", "--popup-blur", "--custom-background", "--custom-border", "--theme-text-primary", "--theme-background", "--panel-glass-surface", "--sidebar-effective-width", "--topbar-rendered-height"]
});
const traceSharedMemoryBytes = 32 * 1024 * 1024;

// Chromium 152 initializes the producer from kPerfettoSharedMemorySizeBytes, a feature parameter in tracing_features.cc.
export const TRACE_TRANSPORT = Object.freeze({ sharedMemoryBytes: traceSharedMemoryBytes, featureSwitch: "enable-features", featureArgument: `kPerfettoBackendParams:shared_memory_size_bytes/${traceSharedMemoryBytes}` });

export const CDP = Object.freeze({
  traceStart: "Tracing.start",
  traceTransfer: "ReturnAsStream",
  traceFormat: "json",
  traceCompression: "gzip",
  streamRead: "IO.read",
  streamClose: "IO.close",
  streamChunkBytes: 1024 * 1024,
  traceRecordMode: "recordUntilFull",
  traceExcludedCategories: ["*"],
  memoryCategory: MEMORY_TRACE_CATEGORY,
  memoryDumpMode: "light",
  layerEventPrefix: "LayerTree.",
  traceEnd: "Tracing.end",
  traceComplete: "Tracing.tracingComplete",
  traceUsage: "Tracing.bufferUsage",
  networkEnable: "Network.enable",
  networkDisable: "Network.disable",
  networkRequest: "Network.requestWillBeSent",
  networkResponse: "Network.responseReceived",
  networkFinished: "Network.loadingFinished",
  networkFailed: "Network.loadingFailed",
  networkBody: "Network.getResponseBody",
  imageResource: "Image",
  successStatus: 200,
  performanceEnable: "Performance.enable",
  performanceDisable: "Performance.disable",
  performanceMetrics: "Performance.getMetrics",
  layerEnable: "LayerTree.enable",
  layerDisable: "LayerTree.disable"
});

export const NATIVE = Object.freeze({ probeTimeoutMs: 10000, maximumSeconds: 60, stopTimeoutMs: 10000 });
