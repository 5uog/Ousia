/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import * as electron from "electron";
import { createRequire } from "node:module";
import { mkdirSync, readFileSync, realpathSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline";
import { cpus, totalmem, release, version, platform, arch, freemem, loadavg } from "node:os";
import { setTimeout as delay } from "node:timers/promises";
import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";
import { CAPTURE, MODES, SCENARIOS } from "../config/contract.mjs";
import { diagnostic, writeJson } from "./files.mjs";
import { nativeCapabilities } from "./native.mjs";
import { captureScenario } from "./scenario.mjs";
import { observeStartup } from "./startup.mjs";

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
  const { presentMon } = JSON.parse(readFileSync(join(results, CAPTURE.manifest), "utf8"));
  const { userDataDirectory } = readJson(BUILD_PATHS.identity);
  const expected = readJson(MANIFEST_PATH);
  const userData = join(profile, userDataDirectory);
  mkdirSync(userData, { recursive: true });
  app.setPath("appData", profile);
  app.setPath("userData", userData);
  app.setPath("sessionData", userData);
  app.setAppLogsPath(join(profile, "logs"));
  const downloads = join(profile, "downloads");
  mkdirSync(downloads, { recursive: true });
  app.setPath("downloads", downloads);
  const abort = new AbortController();
  const input = createInterface({ input: process.stdin, terminal: false });
  input.once("close", () => abort.abort());
  const lines = input[Symbol.asyncIterator]();
  const beforeQuit = () => abort.abort();
  app.on("before-quit", beforeQuit);

  let finishStartup;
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
    writeJson(results, "environment.json", {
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
      measurement: { durationMs: CAPTURE.durationMs, sampleMs: CAPTURE.sampleMs, traceBufferKb: CAPTURE.traceBufferKb }
    });
    console.log(messages.logText("tooling.render_measure.ready", results));
    let index = 0;
    while (!abort.signal.aborted && !window.isDestroyed()) {
      console.log(messages.logText("tooling.render_measure.select"));
      const selected = await lines.next();
      if (selected.done || selected.value === CAPTURE.quit) break;
      const name = selected.value.trim();
      if (!SCENARIOS.includes(name)) {
        console.error(messages.errorText("tooling.render_measure.invalid", name));
        continue;
      }
      console.log(messages.logText("tooling.render_measure.mode"));
      const mode = await lines.next();
      if (mode.done) break;
      if (!MODES.includes(mode.value)) {
        console.error(messages.errorText("tooling.render_measure.invalid", mode.value));
        continue;
      }
      console.log(messages.logText("tooling.render_measure.condition"));
      const condition = await lines.next();
      if (condition.done) break;
      const scenario = join(results, `${++index}-${name}`);
      const status = await captureScenario(electron, window, scenario, name, mode.value, condition.value, abort.signal, presentMon?.state === "available" ? presentMon.path : null);
      console.log(messages.logText("tooling.render_measure.finished", status.state));
    }
    writeJson(results, CAPTURE.status, { state: abort.signal.aborted ? "cancelled" : "completed-unverified", scenarios: index });
  } catch (error) {
    writeJson(results, CAPTURE.status, { state: abort.signal.aborted ? "cancelled" : "failed", error: diagnostic(error) });
    console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
    process.exitCode = 1;
  } finally {
    finishStartup?.("failed");
    input.close();
    app.removeListener("before-quit", beforeQuit);
    app.quit();
  }
}
