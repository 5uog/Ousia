/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { CAPTURE, CDP, DOM, TRACE_CATEGORIES } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";
import { clockMarker, installRendererObserver, removeRendererObserver, rendererSnapshot, scrollWorkspace } from "./renderer.mjs";
import { startNative } from "./native.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {Electron.BrowserWindow} window @param {typeof import("electron").screen} screen */
function dimensions(window, screen) {
  const bounds = window.getBounds();
  return { timeNs: process.hrtime.bigint().toString(), boundsDip: bounds, contentBoundsDip: window.getContentBounds(), minimumDip: window.getMinimumSize(), display: screen.getDisplayMatching(bounds).id, displayScale: screen.getDisplayMatching(bounds).scaleFactor, zoomFactor: window.webContents.getZoomFactor(), maximized: window.isMaximized(), fullScreen: window.isFullScreen(), visible: window.isVisible() };
}

/** @param {Electron.BrowserWindow} window @param {typeof import("electron").screen} screen */
function windowObserver(window, screen) {
  const samples = [];
  const resize = () => samples.push({ type: "resize", ...dimensions(window, screen) });
  const willResize = (_event, bounds, details) => samples.push({ type: "will-resize", requestedBoundsDip: bounds, details, ...dimensions(window, screen) });
  window.on("resize", resize);
  window.on("will-resize", willResize);
  return () => {
    window.removeListener("resize", resize);
    window.removeListener("will-resize", willResize);
    return samples;
  };
}

/** @param {Electron.BrowserWindow} window @param {typeof import("electron").screen} screen @param {string} name @param {AbortSignal} signal */
async function actionLoop(window, screen, name, signal, actions) {
  const deadline = process.hrtime.bigint() + BigInt(CAPTURE.durationMs) * BigInt(CAPTURE.nanosecondsPerMillisecond);
  const bounds = window.getBounds();
  const area = screen.getDisplayMatching(bounds).workArea;
  const [minWidth, minHeight] = window.getMinimumSize();
  let direction = 1;
  while (process.hrtime.bigint() < deadline && !signal.aborted && !window.isDestroyed()) {
    if (name === "scroll") {
      const result = await scrollWorkspace(window.webContents, CAPTURE.scrollStepCssPx * direction);
      actions.push({ timeNs: process.hrtime.bigint().toString(), result });
      if (result && (result.top >= result.max || result.top <= 0)) direction *= -1;
    } else if (name === "programmatic-resize") {
      const current = window.getBounds();
      const width = current.width + direction * CAPTURE.resizeStepDip;
      const height = current.height + direction * CAPTURE.resizeStepDip;
      if (width > area.width || height > area.height || width < minWidth || height < minHeight) direction *= -1;
      else {
        const request = { ...current, width, height };
        actions.push({ timeNs: process.hrtime.bigint().toString(), requestDip: request });
        window.setBounds(request);
      }
    }
    await delay(CAPTURE.actionMs, undefined, { signal });
  }
}

/** @param {Electron.WebContents} contents */
async function pixelCapture(contents, directory, observations) {
  const before = await rendererSnapshot(contents);
  const image = await contents.capturePage();
  writeFileSync(join(directory, CAPTURE.screenshot), image.toPNG());
  const after = await rendererSnapshot(contents);
  const metadata = { before, after, size: image.getSize(), scaleFactors: image.getScaleFactors(), captureStage: "webContents.capturePage", colorSpace: "PNG metadata; not OS presentation", matchedGifFrame: null };
  writeJson(directory, CAPTURE.screenshotMetadata, metadata);
  observations.pixelCapture = metadata;
}

/** @param {typeof import("electron")} electron @param {Electron.BrowserWindow} window @param {string} directory @param {string} name @param {string} mode @param {string} condition @param {AbortSignal} signal @param {string | null} [presentMonPath] @param {(text: string) => void} [report] */
export async function captureScenario(electron, window, directory, name, mode, condition, signal, presentMonPath = null, report = console.log) {
  const { app, screen, contentTracing } = electron;
  const contents = window.webContents;
  const status = {
    categories: null,
    contract: CAPTURE.version,
    name,
    mode,
    condition,
    state: "started",
    diagnostics: [],
    coverage: { chromium: "not-started", native: "not-started", react: "not-instrumented", gpuAllocation: "requires-trace-event-validation", osPresentation: "requires-native-event-validation" }
  };
  const observations = {
    measurementStartNs: null,
    measurementEndNs: null,
    units: { main: "process.hrtime bigint nanoseconds", renderer: "performance.now milliseconds relative to timeOrigin", nativeBounds: "Electron DIP", rendererBounds: "CSS px", trace: "Chromium trace timestamp microseconds" },
    clocks: [],
    main: [],
    actions: [],
    buffer: [],
    memory: [],
    layers: [],
    performance: [],
    initial: null,
    final: null,
    renderer: null,
    pixelCapture: null
  };
  const issue = (stage, error) => status.diagnostics.push({ stage, ...diagnostic(error) });
  const attempt = async (stage, operation) => {
    try {
      return await operation();
    } catch (error) {
      issue(stage, error);
      return null;
    }
  };
  writeJson(directory, CAPTURE.status, status);

  let stopWindow, stopNative, tracing = false, observing = false, attached = false, layerEnabled = false, performanceEnabled = false;
  const layerMessage = (_event, method, params) => {
    if (method.startsWith("LayerTree.")) observations.layers.push({ timeNs: process.hrtime.bigint().toString(), method, params });
  };
  try {
    observations.initial = { window: dimensions(window, screen), renderer: await rendererSnapshot(contents), metrics: app.getAppMetrics() };
    if (name === "pixels") {
      report(messages.logText("tooling.render_measure.begin", CAPTURE.focusDelayMs / CAPTURE.millisecondsPerSecond, 0));
      await delay(CAPTURE.focusDelayMs, undefined, { signal });
      await pixelCapture(contents, directory, observations);
      status.state = "captured-unverified";
      status.coverage.chromium = "not-requested";
      status.coverage.native = "not-requested";
      return status;
    }

    const available = await contentTracing.getCategories();
    const advertised = new Set(available.flatMap((group) => group.split(",")));
    const requested = [...TRACE_CATEGORIES.low, ...(mode === "detailed" ? TRACE_CATEGORIES.detailed : [])];
    const included = requested.filter((category) => advertised.has(category));
    status.categories = { available, requested, included, notAdvertised: requested.filter((category) => !advertised.has(category)) };
    if (included.length === 0) throw new Error(messages.errorText("tooling.render_measure.unavailable", "Chromium trace categories"));
    if (signal.aborted) throw signal.reason;

    if (mode === "detailed") {
      await attempt("cdp-attach", () => {
        contents.debugger.attach();
        attached = true;
        contents.debugger.on("message", layerMessage);
      });
      if (attached) {
        performanceEnabled = await attempt("cdp-performance-enable", async () => {
          await contents.debugger.sendCommand(CDP.performanceEnable);
          return true;
        }) === true;
        layerEnabled = await attempt("cdp-layer-enable", async () => {
          await contents.debugger.sendCommand(CDP.layerEnable);
          return true;
        }) === true;
      }
    }
    if (performanceEnabled) observations.performance.push({ stage: "before", beforeNs: process.hrtime.bigint().toString(), result: await attempt("cdp-performance-before", () => contents.debugger.sendCommand(CDP.performanceMetrics)), afterNs: process.hrtime.bigint().toString() });
    const gpuPids = app.getAppMetrics().filter(({ type }) => type === "GPU").map(({ pid }) => pid);
    stopNative = await attempt("native-start", () => startNative(directory, [process.pid, ...gpuPids], presentMonPath));
    status.coverage.native = stopNative ? "started" : "unavailable";
    stopWindow = windowObserver(window, screen);
    await installRendererObserver(contents);
    observing = true;
    await contentTracing.startRecording({
      recording_mode: "record-until-full",
      trace_buffer_size_in_kb: CAPTURE.traceBufferKb,
      included_categories: included,
      excluded_categories: ["*"],
      ...(included.includes("disabled-by-default-memory-infra") ? {
      memory_dump_config: {
      triggers: [
      { mode: "light", periodic_interval_ms: CAPTURE.sampleMs }
    ]
    }
    } : {})
    });
    tracing = true;
    status.coverage.chromium = "started";
    report(messages.logText("tooling.render_measure.begin", CAPTURE.focusDelayMs / CAPTURE.millisecondsPerSecond, CAPTURE.durationMs / CAPTURE.millisecondsPerSecond));
    await delay(CAPTURE.focusDelayMs, undefined, { signal });
    observations.clocks.push(await clockMarker(contents, `${DOM.clockPrefix}-start`));
    observations.measurementStartNs = process.hrtime.bigint().toString();

    const sampling = new AbortController();
    const sample = async () => {
      while (!sampling.signal.aborted) {
        const usage = await attempt("trace-buffer", () => contentTracing.getTraceBufferUsage());
        observations.buffer.push({ timeNs: process.hrtime.bigint().toString(), usage });
        if (mode === "detailed") observations.memory.push({ timeNs: process.hrtime.bigint().toString(), metrics: app.getAppMetrics(), main: process.memoryUsage() });
        await delay(CAPTURE.sampleMs, undefined, { signal: sampling.signal }).catch(() => {});
      }
    };
    const pending = sample();
    try {
      await actionLoop(window, screen, name, signal, observations.actions);
    } finally {
      observations.measurementEndNs = process.hrtime.bigint().toString();
      sampling.abort();
      await pending;
    }
    if (signal.aborted || window.isDestroyed()) throw signal.reason;
    status.state = "captured-unverified";
  } catch (error) {
    issue("scenario", error);
    status.state = signal.aborted ? "cancelled" : "failed";
  } finally {
    if (tracing) {
      if (!contents.isDestroyed()) observations.clocks.push(await attempt("clock-end", () => clockMarker(contents, `${DOM.clockPrefix}-end`)));
      const usage = await attempt("trace-buffer-final", () => contentTracing.getTraceBufferUsage());
      observations.buffer.push({ timeNs: process.hrtime.bigint().toString(), usage });
      const tracePath = await attempt("trace-stop", () => contentTracing.stopRecording(join(directory, CAPTURE.trace)));
      const incomplete = observations.buffer.some(({ usage }) => !usage || !Number.isFinite(usage.percentage) || usage.percentage >= CAPTURE.bufferWarningFraction);
      status.coverage.chromium = tracePath ? incomplete ? "buffer-risk" : "captured-unverified" : "failed";
    }
    if (stopWindow) observations.main = stopWindow();
    if (observing && !contents.isDestroyed()) observations.renderer = await attempt("renderer-observer-stop", () => removeRendererObserver(contents));
    if (attached && !contents.isDestroyed() && contents.debugger.isAttached()) {
      if (performanceEnabled) {
        observations.performance.push({ stage: "after", beforeNs: process.hrtime.bigint().toString(), result: await attempt("cdp-performance-after", () => contents.debugger.sendCommand(CDP.performanceMetrics)), afterNs: process.hrtime.bigint().toString() });
        await attempt("cdp-performance-disable", () => contents.debugger.sendCommand(CDP.performanceDisable));
      }
      if (layerEnabled) await attempt("cdp-layer-disable", () => contents.debugger.sendCommand(CDP.layerDisable));
      contents.debugger.removeListener("message", layerMessage);
      await attempt("cdp-detach", () => contents.debugger.detach());
    }
    if (stopNative) {
      const records = await attempt("native-stop", stopNative);
      status.coverage.native = records?.some((record) => record.status === "captured-unverified") ? "captured-unverified" : "failed-or-missing";
    }
    if (!window.isDestroyed()) observations.final = await attempt("final-snapshot", async () => ({ window: dimensions(window, screen), renderer: await rendererSnapshot(contents), metrics: app.getAppMetrics() }));
    writeJson(directory, CAPTURE.observations, observations);
    writeJson(directory, CAPTURE.status, status);
  }
  return status;
}
