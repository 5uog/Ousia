/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CAPTURE = Object.freeze({ version: 10, directory: "runtime-data/render-measure", application: "application", fixtures: "tooling/render-measure/assets", fixtureDirectory: "fixtures", profile: "profile", results: "results", manifest: "manifest.json", status: "status.json", trace: "chromium.json", observations: "observations.json", native: "native", screenshot: "capture.png", screenshotMetadata: "capture.json", summary: "summary.json", entry: "tooling/render-measure/scripts/record.mjs", stagedEntry: "measure-entry.mjs", executionPrefix: "ousia-render-", sessionPrefix: "session-", startupDiagnostics: "startup.json", childStdout: "application.stdout.txt", childStderr: "application.stderr.txt", processExit: "process-exit.json", executionEnvironment: "OUSIA_RENDER_MEASURE_EXECUTION", environment: "OUSIA_RENDER_MEASURE_SESSION", startupPollMs: 250, focusDelayMs: 3000, durationMs: 15000, sampleMs: 1000, actionMs: 100, resizeStepDip: 8, scrollStepCssPx: 40, traceBufferKb: 128 * 1024, detailedTraceBufferKb: 512 * 1024, bufferWarningFraction: 0.95, millisecondsPerSecond: 1000, nanosecondsPerMillisecond: 1000000, traceMicrosecondsPerMillisecond: 1000, quit: "quit" });
export const SCENARIOS = Object.freeze(["idle", "scroll", "programmatic-resize", "manual-resize", "native-resize", "search", "interaction", "pixels"]);
export const MODES = Object.freeze(["low", "detailed"]);
export const TRACE_CATEGORIES = Object.freeze({
  low: ["benchmark", "cc", "viz", "gpu", "blink.user_timing", "devtools.timeline", "electron"],
  detailed: ["blink", "blink.style", "disabled-by-default-devtools.timeline", "disabled-by-default-devtools.timeline.frame", "disabled-by-default-devtools.timeline.invalidationTracking", "disabled-by-default-cc.debug", "disabled-by-default-cc.debug.picture", "disabled-by-default-viz.debug", "disabled-by-default-gpu.service", "disabled-by-default-gpu.device", "disabled-by-default-memory-infra", "disabled-by-default-skia", "input", "latencyInfo"]
});
export const DOM = Object.freeze({
  workspace: ".workspace",
  sections: ".settings-section",
  settings: "[data-panel=settings]",
  background: "--theme-background-image",
  clockPrefix: "ousia-measure-clock",
  observer: "__ousiaRenderMeasure",
  themeVariables: ["--theme-background-brightness", "--theme-background-blur-radius", "--chrome-blur", "--settings-section-blur", "--popup-blur", "--custom-background", "--custom-border", "--theme-text-primary", "--theme-background", "--panel-glass-surface", "--sidebar-effective-width", "--topbar-rendered-height"]
});
export const CDP = Object.freeze({ traceStart: "Tracing.start", traceEnd: "Tracing.end", traceData: "Tracing.dataCollected", traceComplete: "Tracing.tracingComplete", traceUsage: "Tracing.bufferUsage", networkEnable: "Network.enable", networkDisable: "Network.disable", networkRequest: "Network.requestWillBeSent", networkResponse: "Network.responseReceived", networkFinished: "Network.loadingFinished", networkFailed: "Network.loadingFailed", networkBody: "Network.getResponseBody", imageResource: "Image", successStatus: 200, performanceEnable: "Performance.enable", performanceDisable: "Performance.disable", performanceMetrics: "Performance.getMetrics", layerEnable: "LayerTree.enable", layerDisable: "LayerTree.disable" });

export const NATIVE = Object.freeze({ probeTimeoutMs: 10000, maximumSeconds: 60, stopTimeoutMs: 10000 });
