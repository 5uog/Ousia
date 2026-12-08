/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/* global window, document, File, DataTransfer, Event, getComputedStyle */

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE, DOM } from "../../config/contract.mjs";
import { absolute } from "../../../repository/src/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { rendererSnapshot } from "../renderer.mjs";
import { backgroundUrl, verifyBackground } from "./background-verification.mjs";
import { observeBackgroundResponses } from "./background-response.mjs";

function invoke(bridge, operation, input) {
  return Reflect.apply(Reflect.get(Reflect.get(window, bridge), operation), Reflect.get(window, bridge), [input]);
}

function inspect(selectors, dom) {
  const submit = /** @type {HTMLButtonElement | null} */ (document.querySelector(selectors.backgroundSubmit));
  const remove = /** @type {HTMLButtonElement | null} */ (document.querySelector(selectors.backgroundRemove));
  const playback = /** @type {HTMLButtonElement | null} */ (document.querySelector(selectors.gifPlayback));
  const background = getComputedStyle(document.body, dom.layerAfter).backgroundImage;
  return { submit: submit && !submit.disabled, remove: remove && !remove.disabled, playback: playback && !playback.disabled ? playback.getAttribute("aria-checked") : null, background, language: document.documentElement.lang, theme: document.documentElement.dataset.theme, sidebar: /** @type {HTMLElement | null} */ (document.querySelector(selectors.shell))?.dataset, grid: Boolean(document.querySelector(selectors.debugGridOverlay)) };
}

function click(selector) {
  const element = /** @type {HTMLButtonElement | null} */ (document.querySelector(selector));
  if (!element || element.disabled) return false;
  element.click();
  return true;
}

function chooseFile(selector, bytes, filename, mime) {
  const input = /** @type {HTMLInputElement | null} */ (document.querySelector(selector));
  if (!input || input.disabled) return false;
  const transfer = new DataTransfer();
  transfer.items.add(new File([Uint8Array.from(bytes)], filename, { type: mime }));
  input.files = transfer.files;
  input.dispatchEvent(new Event("change", { bubbles: true }));
  return true;
}

function toggleGrid(selectors, desired) {
  const checkbox = /** @type {HTMLInputElement | undefined} */ (document.querySelectorAll(selectors.debugGridCheckbox)[selectors.debugGridIndex]);
  if (!checkbox || checkbox.disabled) return false;
  if (checkbox.checked !== desired) checkbox.click();
  return true;
}

function scrollTop(selector) {
  const element = document.querySelector(selector);
  if (!element) return false;
  element.scrollTop = 0;
  return true;
}

/** @param {Electron.WebContents} contents @param {Function} operation @param {...any} args */
function evaluate(contents, operation, ...args) {
  return contents.executeJavaScript(`(${operation.toString()})(...${JSON.stringify(args)})`);
}

function requireState(condition, stage) {
  if (!condition) throw new Error(messages.errorText("tooling.render_measure.invalid", stage));
}

async function waitFor(predicate, stage, signal, evidence = () => null) {
  const deadline = Date.now() + AUTOMATION.readyTimeoutMs;
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    const value = await predicate();
    if (value) return value;
    await delay(CAPTURE.startupPollMs, undefined, { signal });
  }
  throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ stage, lastObservation: evidence() })));
}

/** @param {Electron.WebContents} contents @param {AbortSignal} signal */
export function createSettingsDriver(contents, signal) {
  const call = async (operation, input = undefined) => {
    const result = await evaluate(contents, invoke, AUTOMATION.bridge, operation, input ?? null);
    requireState(result?.ok, JSON.stringify({ operation, error: result?.error }));
    return result.value;
  };
  const state = () => evaluate(contents, inspect, AUTOMATION, DOM);
  const snapshot = () => call("snapshot");
  let defaults, currentBackground = null, grid = false;

  const navigate = async (destination) => {
    await call("navigate", destination);
    await waitFor(async () => {
      const current = await snapshot();
      return current.page === destination.page && current.settingsCategory === destination.category;
    }, "navigation", signal);
  };

  const applyBackground = async (background, before) => {
    if (background === currentBackground && (before.appearance.backgroundImage !== null) === (background !== "none")) return;
    currentBackground = null;
    if (before.appearance.backgroundImage !== null) {
      await waitFor(async () => (await state()).remove, "background removal control", signal);
      requireState(await evaluate(contents, click, AUTOMATION.backgroundRemove), "background removal");
      await waitFor(async () => (await snapshot()).appearance.backgroundImage === null && (await state()).background === DOM.emptyBackground, "background removal projection", signal);
    }
    if (background !== "none") {
      const file = AUTOMATION.backgroundFiles[background];
      const bytes = readFileSync(absolute(join(CAPTURE.fixtures, file)));
      requireState(await evaluate(contents, chooseFile, AUTOMATION.backgroundInput, [...bytes], file, background === "png" ? AUTOMATION.fixtureMime.png : AUTOMATION.fixtureMime.gif), "background file selection");
      await waitFor(async () => (await state()).submit, "background draft", signal);
      if (background === "gif-still") {
        const playback = await state();
        requireState(playback.playback === "true", "GIF playback state");
        requireState(await evaluate(contents, click, AUTOMATION.gifPlayback), "GIF frame selection");
        await waitFor(async () => {
          const value = await state();
          return value.submit && value.playback === "false";
        }, "GIF still draft", signal);
      }
      requireState(await evaluate(contents, click, AUTOMATION.backgroundSubmit), "background apply");
      await waitFor(async () => (await snapshot()).appearance.backgroundImage !== null, "background saved", signal);
    }
  };

  const prepare = async (settings, observer) => {
    signal.throwIfAborted();
    if (grid !== settings.grid) {
      await navigate(AUTOMATION.debugNavigation);
      await waitFor(() => evaluate(contents, toggleGrid, AUTOMATION, settings.grid), "layout grid control", signal);
      grid = settings.grid;
    }
    await navigate(AUTOMATION.themeNavigation);
    await waitFor(async () => (await state()).submit !== null, "theme settings DOM", signal);
    const before = await snapshot();
    defaults ??= before.appearance;
    // Temporarily clear high contrast so a newly applied background can be verified.
    const appearance = {
      ...before.appearance,
      language: settings.language,
      theme: settings.theme,
      highContrast: false,
      backgroundMode: settings.layout,
      customTheme: settings.theme === "custom" ? {
        ...defaults.customTheme,
        colors: { ...defaults.customTheme.colors, accent: AUTOMATION.customAccent }
      } : defaults.customTheme,
      sidebar: { ...defaults.sidebar, placement: settings.placement, mode: settings.sidebarMode, autoCollapse: settings.autoCollapse },
      typography: { ...defaults.typography, uiScale: settings.scale ?? defaults.typography.uiScale },
      visuals: { ...defaults.visuals, glassBlur: settings.glassBlur ?? defaults.visuals.glassBlur, backgroundBlur: settings.backgroundBlur ?? defaults.visuals.backgroundBlur }
    };
    if (JSON.stringify(appearance) !== JSON.stringify(before.appearance)) await call("setAppearance", { expectedRevision: before.appearanceRevision, value: appearance });
    await waitFor(async () => {
      const shell = await state();
      return shell.language === settings.language && shell.theme === (await snapshot()).resolvedTheme && shell.sidebar?.sidebarPlacement === settings.placement && shell.sidebar?.sidebarMode === settings.sidebarMode;
    }, "theme projection before background", signal);
    if (currentBackground !== settings.background) await delay(AUTOMATION.settleMs, undefined, { signal });
    await applyBackground(settings.background, await snapshot());
    let backgroundObservation;
    const backgroundVerification = await waitFor(async () => {
      const current = await snapshot();
      const shell = await state();
      const id = current.appearance.backgroundImage;
      const playback = settings.background === "gif" ? shell.playback === "true" : settings.background === "gif-still" ? shell.playback === "false" : true;
      backgroundObservation = { variant: settings.background, id, css: shell.background, playback: shell.playback, verification: null };
      const projected = settings.background === "none" ? id === null && shell.background === DOM.emptyBackground : id !== null && backgroundUrl(shell.background) && playback;
      if (!projected) return null;

      const verified = await verifyBackground(contents, settings.background, id, shell.background, observer);
      backgroundObservation.verification = verified;
      if (verified.state === "awaiting-image-response" || verified.state === "missing-projection") return null;
      requireState(verified.state === "verified", JSON.stringify(backgroundObservation));
      return verified;
    }, "background projection before verification", signal, () => backgroundObservation);
    if (settings.highContrast && !(await snapshot()).appearance.highContrast) {
      const current = await snapshot();
      await call("setAppearance", {
        expectedRevision: current.appearanceRevision,
        value: { ...current.appearance, highContrast: true }
      });
    }
    let appearanceObservation;
    const effective = await waitFor(async () => {
      const current = await snapshot();
      const observed = await rendererSnapshot(contents);
      const expectedBackground = settings.background !== "none" && !settings.highContrast;
      const [size, repeat] = AUTOMATION.backgroundLayouts[settings.layout];
      const layer = observed.layers?.find(({ pseudo }) => pseudo === DOM.layerAfter);
      const applied = current.appearance;
      const shell = await state();
      appearanceObservation = { requested: settings, applied, renderer: observed, shell, zoomFactor: contents.getZoomFactor() };
      if (applied.theme !== settings.theme || applied.language !== settings.language || applied.highContrast !== settings.highContrast || applied.backgroundMode !== settings.layout || applied.sidebar.placement !== settings.placement || applied.sidebar.mode !== settings.sidebarMode || applied.sidebar.autoCollapse !== settings.autoCollapse || applied.typography.uiScale !== appearance.typography.uiScale || applied.visuals.glassBlur !== appearance.visuals.glassBlur || applied.visuals.backgroundBlur !== appearance.visuals.backgroundBlur) return null;
      if (observed.language !== settings.language || observed.dataset?.highContrast !== String(settings.highContrast) || observed.dataset?.theme !== current.resolvedTheme || observed.backgroundEnabled !== expectedBackground || shell.grid !== settings.grid || shell.sidebar?.sidebarPlacement !== settings.placement || shell.sidebar?.sidebarMode !== settings.sidebarMode || shell.sidebar?.sidebarAuto !== String(settings.autoCollapse)) return null;
      if (expectedBackground && (observed.backgroundAsset?.type !== AUTOMATION.fixtureMime[settings.background] || !observed.backgroundAsset?.sha256 || layer?.backgroundSize !== size || layer?.backgroundRepeat !== repeat)) return null;
      if (!observed.sections?.length || !observed.workspace || observed.fontStatus !== "loaded" || Math.abs(contents.getZoomFactor() - appearance.typography.uiScale / AUTOMATION.percentUnit) > AUTOMATION.zoomTolerance) return null;
      return { appearance: applied, appearanceRevision: current.appearanceRevision, renderer: observed };
    }, "appearance projection", signal, () => appearanceObservation);
    currentBackground = settings.background;
    requireState(await evaluate(contents, scrollTop, DOM.workspace), "workspace reset");
    await delay(AUTOMATION.settleMs, undefined, { signal });
    return { ...effective, backgroundVerification };
  };

  return async (settings) => {
    signal.throwIfAborted();
    const observer = await observeBackgroundResponses(contents);
    try {
      return await prepare(settings, observer);
    } finally {
      await observer.close();
    }
  };
}
