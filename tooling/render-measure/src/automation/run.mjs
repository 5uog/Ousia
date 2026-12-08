/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { AUTOMATION } from "../../config/automation.mjs";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { requireStorage } from "../storage.mjs";
import { diagnostic, writeJson } from "../files.mjs";
import { captureScenario } from "../scenario.mjs";
import { runResizePreflights, verifyNativeResize } from "./preflight.mjs";
import { createSettingsDriver } from "./settings.mjs";
import { clearInteraction, openSearch } from "./interaction.mjs";
import { createPlan } from "./plan.mjs";
import { openBroker } from "../native/broker/client.mjs";

/** @param {Electron.BrowserWindow} window @param {Electron.Display} display @param {AbortSignal} signal */
async function normalizeWindow(window, display, signal) {
  if (window.isFullScreen()) window.setFullScreen(false);
  if (window.isMaximized()) window.unmaximize();
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
  const area = display.workArea;
  const [minWidth, minHeight] = window.getMinimumSize();
  const width = Math.max(minWidth, Math.floor(area.width * AUTOMATION.windowFraction));
  const height = Math.max(minHeight, Math.floor(area.height * AUTOMATION.windowFraction));
  const target = { x: area.x + Math.floor((area.width - width) / 2), y: area.y + Math.floor((area.height - height) / 2), width, height };
  window.setBounds(target);
  await delay(AUTOMATION.settleMs, undefined, { signal });
  return { requestedDip: target, actualDip: window.getBounds(), display: display.id, scaleFactor: display.scaleFactor };
}

/** @param {typeof import("electron")} electron @param {Electron.BrowserWindow} window @param {string} results @param {string} execution @param {any} manifest @param {AbortSignal} signal @param {(text: string) => void} report */
export async function runAutomation(electron, window, results, execution, manifest, signal, report) {
  const root = dirname(dirname(results));
  requireStorage(root, results, execution);
  const screen = electron.screen;
  const primary = screen.getPrimaryDisplay();
  const displays = screen.getAllDisplays().map((display) => ({ id: display.id, primary: display.id === primary.id, scaleFactor: display.scaleFactor }));
  const plan = createPlan(process.platform, displays, manifest.automation?.repetitions ?? AUTOMATION.defaultRepetitions);
  writeJson(results, AUTOMATION.plan, { version: AUTOMATION.version, displays, entries: plan });
  report(messages.logText("tooling.render_measure.auto_plan", plan.length));
  const prepare = createSettingsDriver(window.webContents, signal);
  const broker = openBroker(execution);
  const counts = {};
  const backgroundDirectory = join(results, AUTOMATION.backgroundPreflightDirectory);
  const backgrounds = new Map();
  report(messages.logText("tooling.render_measure.preflight_background"));
  for (const entry of plan) {
    signal.throwIfAborted();
    const variant = entry.settings.background;
    if (backgrounds.has(variant)) continue;
    requireStorage(root, results, execution);
    const target = join(backgroundDirectory, variant);
    report(messages.logText("tooling.render_measure.preflight_background_variant", variant));
    try {
      await normalizeWindow(window, primary, signal);
      const applied = await prepare(entry.settings);
      writeJson(target, CAPTURE.status, { state: "verified", applied });
      backgrounds.set(variant, { state: "verified" });
    } catch (error) {
      const failure = { state: "failed", variant, diagnostic: diagnostic(error) };
      writeJson(target, CAPTURE.status, failure);
      backgrounds.set(variant, failure);
      report(messages.logText("tooling.render_measure.scenario_incomplete", variant, failure.diagnostic.message, target));
      if (signal.aborted || window.isDestroyed()) throw error;
    }
  }
  const backgroundPreflight = { state: [...backgrounds.values()].every(({ state }) => state === "verified") ? "verified" : "incomplete", variants: Object.fromEntries(backgrounds) };
  writeJson(backgroundDirectory, CAPTURE.status, backgroundPreflight);
  let resizePreflight = null;
  if (process.platform === "win32") {
    const directory = join(results, NATIVE_DRAG.preflightDirectory);
    const executable = manifest.nativeDrag?.executable;
    report(messages.logText("tooling.render_measure.preflight_resize"));
    resizePreflight = await runResizePreflights(directory, signal, async (edge, target) => {
      if (window.isDestroyed()) throw new Error(messages.errorText("tooling.render_measure.unavailable", "desktop"));
      await normalizeWindow(window, primary, signal);
      return verifyNativeResize(window, screen, target, executable, edge, signal);
    }, report);
  }
  for (const entry of plan) {
    signal.throwIfAborted();
    const traceLimit = requireStorage(root, results, execution);
    const directory = join(results, `${entry.index}-${entry.name}`);
    report(messages.logText("tooling.render_measure.auto_step", entry.index, plan.length, entry.condition, entry.mode));
    let status;
    if (!entry.supported) {
      status = { contract: CAPTURE.version, ...entry, state: "unsupported-platform" };
      writeJson(directory, CAPTURE.status, status);
    } else {
      try {
        await clearInteraction(window.webContents);
        const display = entry.settings.display === AUTOMATION.primaryDisplay ? primary : screen.getAllDisplays().find(({ id }) => id === entry.settings.display);
        if (!display) throw new Error(messages.errorText("tooling.render_measure.unavailable", "display"));
        await normalizeWindow(window, display, signal);
        const applied = await prepare(entry.settings);
        const geometry = await normalizeWindow(window, display, signal);
        await clearInteraction(window.webContents);
        if (screen.getDisplayMatching(window.getBounds()).id !== display.id) throw new Error(messages.errorText("tooling.render_measure.invalid", "display projection"));
        if (entry.popup) await openSearch(window.webContents, signal);
        writeJson(directory, AUTOMATION.preparation, { entry, geometry, applied });
        status = await captureScenario(electron, window, directory, entry.name, entry.mode, entry.condition, signal, manifest.presentMon?.state === "available" ? manifest.presentMon.path : null, report, entry, broker, manifest.nativeDrag?.executable ?? null, traceLimit);
      } catch (error) {
        status = { contract: CAPTURE.version, ...entry, state: signal.aborted ? "cancelled" : "preparation-failed", diagnostic: diagnostic(error) };
        writeJson(directory, CAPTURE.status, status);
      } finally {
        if (!window.isDestroyed()) await clearInteraction(window.webContents).catch(() => {});
      }
    }
    requireStorage(root, results, execution);
    counts[status.state] = (counts[status.state] ?? 0) + 1;
    report(messages.logText("tooling.render_measure.finished", status.state));
    signal.throwIfAborted();
    if (window.isDestroyed()) throw new Error(messages.errorText("tooling.render_measure.unavailable", "desktop"));
    if (status.coverage?.nativeDrag === "cleanup-unconfirmed") throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(status.diagnostics)));
    if (status.state !== "captured-unverified") report(messages.logText("tooling.render_measure.scenario_incomplete", entry.condition, status.state, join(directory, CAPTURE.status)));
    if (status.state === "invalid-native-coverage" || status.native?.final?.complete === false) report(messages.logText("tooling.render_measure.native_incomplete", status.coverage.native, status.coverage.rawNative, join(directory, CAPTURE.status)));
  }
  return { planned: plan.length, counts, backgroundPreflight, resizePreflight };
}
