/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import * as electron from "electron";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { cpus, totalmem, release, version, platform, arch, freemem, loadavg } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";
import { PERFETTO } from "../config/perfetto.mjs";
import { CAPTURE, CDP, TRACE_TRANSPORT } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";
import { nativeCapabilities } from "./native.mjs";
import { runAutomation } from "./automation/run.mjs";
import { observeStartup } from "./startup.mjs";
import { CONTROL } from "../config/control.mjs";
import { openCollectorControl } from "./control/receiver.mjs";

const { app, BrowserWindow, screen } = electron;
const require = createRequire(import.meta.url);

async function waitForDesktop(signal) {
  const { html } = readJson(BUILD_PATHS.desktopFiles);
  const target = pathToFileURL(join(app.getAppPath(), BUILD_PATHS.appOutput, html)).href;
  // The product owns startup deadlines; the collector must not interrupt an in-flight startup.
  while (!signal.aborted) {
    const window = BrowserWindow.getAllWindows().find((candidate) => !candidate.isDestroyed() && candidate.isVisible() && candidate.webContents.getURL() === target && !candidate.webContents.isLoading());
    if (window) return window;
    await delay(CAPTURE.startupPollMs, undefined, { signal });
  }
  throw signal.reason;
}

/** @param {string} directory @param {string} execution */
export async function record(directory, execution) {
  if (!directory || !execution || realpathSync(app.getAppPath()) !== realpathSync(join(execution, CAPTURE.application)) || app.isPackaged || app.isReady()) {
    console.error(messages.errorText("tooling.render_measure.unavailable", "pre-ready isolation"));
    app.exit(1);
    return;
  }
  const results = join(directory, CAPTURE.results);
  const profile = join(execution, CAPTURE.profile);
  const manifest = JSON.parse(readFileSync(join(results, CAPTURE.manifest), "utf8"));
  const { presentMon } = manifest;
  const { userDataDirectory } = readJson(BUILD_PATHS.identity);
  const expected = readJson(MANIFEST_PATH);
  const userData = join(profile, userDataDirectory);
  mkdirSync(userData, { recursive: true });
  app.setPath("temp", join(execution, CAPTURE.temporary));
  app.setPath("appData", profile);
  app.setPath("userData", userData);
  app.setPath("sessionData", userData);
  app.setAppLogsPath(join(profile, CAPTURE.profileLogs));
  const downloads = join(profile, CAPTURE.profileDownloads);
  mkdirSync(downloads, { recursive: true });
  app.setPath("downloads", downloads);
  const abort = new AbortController();
  const endpoint = process.env[CONTROL.endpointEnvironment];
  const token = process.env[CONTROL.tokenEnvironment];
  delete process.env[CONTROL.endpointEnvironment];
  delete process.env[CONTROL.tokenEnvironment];
  const control = openCollectorControl(endpoint, token, abort);
  const beforeQuit = () => abort.abort();
  app.on("before-quit", beforeQuit);
  process.on("SIGINT", beforeQuit);
  process.on("SIGTERM", beforeQuit);

  let finishStartup;
  let outcome;
  try {
    finishStartup = observeStartup(app, results);
    if (app.getVersion() !== expected.version || process.versions.electron !== expected.devDependencies.electron) throw new Error(messages.errorText("tooling.render_measure.invalid", "runtime version"));
    require(join(app.getAppPath(), BUILD_PATHS.mainOutput));
    await app.whenReady();
    const window = await waitForDesktop(abort.signal);
    finishStartup("ready");
    finishStartup = undefined;
    window.once("closed", beforeQuit);
    let gpu;
    try {
      gpu = { status: "captured", complete: await app.getGPUInfo("complete"), features: app.getGPUFeatureStatus() };
    } catch (error) {
      gpu = { status: "failed", error: diagnostic(error) };
    }
    writeJson(results, CAPTURE.environmentFile, {
      versions: process.versions,
      platform: platform(),
      arch: arch(),
      osRelease: release(),
      osVersion: version(),
      cpu: cpus(),
      memoryBytes: { total: totalmem(), free: freemem() },
      loadAverage: loadavg(),
      gpu,
      displays: screen.getAllDisplays(),
      hardwareAcceleration: app.isHardwareAccelerationEnabled(),
      browserPid: process.pid,
      initialMetrics: app.getAppMetrics(),
      native: nativeCapabilities(presentMon),
      clock: { wallMs: Date.now(), monotonicNs: process.hrtime.bigint().toString() },
      measurement: { traceBackend: CDP.traceTransfer, perfettoBackend: PERFETTO.backend, traceMetadataBufferKb: PERFETTO.metadataBufferKb, traceDetailedFlushMs: PERFETTO.detailedFlushMs, traceIncrementalStateClearMs: PERFETTO.incrementalStateClearMs, traceSharedMemoryRequestedBytes: TRACE_TRANSPORT.sharedMemoryBytes, traceFeatureSwitchValue: app.commandLine.getSwitchValue(TRACE_TRANSPORT.featureSwitch), durationMs: CAPTURE.durationMs, sampleMs: CAPTURE.sampleMs, traceBufferKb: CAPTURE.traceBufferKb, detailedTraceBufferKb: CAPTURE.detailedTraceBufferKb }
    });
    abort.signal.throwIfAborted();
    control.report(messages.logText("tooling.render_measure.auto_ready", results));
    outcome = await runAutomation(electron, window, results, execution, manifest, abort.signal, control.report);
    if (control.failure) throw control.failure;
    abort.signal.throwIfAborted();
    const complete = Object.keys(outcome.counts).every((state) => state === "captured-unverified");
    writeJson(results, CAPTURE.status, { state: complete ? "completed-unverified" : "completed-with-invalid-scenarios", ...outcome });
  } catch (error) {
    writeJson(results, CAPTURE.status, { state: abort.signal.aborted && !control.failure ? "cancelled" : "failed", outcome, error: diagnostic(error) });
    console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
    if (error instanceof Error && error.cause) console.error(error.cause);
    process.exitCode = 1;
  } finally {
    finishStartup?.(abort.signal.aborted && !control.failure ? "cancelled" : "failed");
    await control.close();
    app.removeListener("before-quit", beforeQuit);
    process.removeListener("SIGINT", beforeQuit);
    process.removeListener("SIGTERM", beforeQuit);
    app.quit();
  }
}
