/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/* global document, window, innerWidth, innerHeight, devicePixelRatio, visualViewport, getComputedStyle, Element */

import { DOM } from "../config/contract.mjs";
import { AUTOMATION } from "../config/automation.mjs";

async function snapshot(selectors, automation) {
  const workspace = document.querySelector(selectors.workspace);
  const root = document.documentElement;
  const rectangle = (element) => element.getBoundingClientRect().toJSON();
  const style = getComputedStyle(root);
  const layers = ["::before", "::after"].map((pseudo) => {
    const value = getComputedStyle(document.body, pseudo);
    return { pseudo, content: value.content, clipPath: value.clipPath, filter: value.filter, backdropFilter: value.backdropFilter, zIndex: value.zIndex, backgroundSize: value.backgroundSize, backgroundPosition: value.backgroundPosition, backgroundRepeat: value.backgroundRepeat };
  });
  const background = getComputedStyle(document.body, "::after").backgroundImage;
  const localUrl = /^url\(["']?(blob:[^"')]+)["']?\)$/u.exec(background)?.[1];
  let backgroundAsset = null;
  if (localUrl) {
    try {
      const blob = await (await fetch(localUrl)).blob();
      const digest = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
      backgroundAsset = { sha256: Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join(""), type: blob.type, bytes: blob.size };
    } catch (error) {
      backgroundAsset = { error: String(error) };
    }
  }
  return {
    popupOpen: Boolean(document.querySelector(automation.searchOpen)),
    backgroundAsset,
    backgroundEnabled: background !== "none",
    timeOriginMs: performance.timeOrigin,
    nowMs: performance.now(),
    viewport: {
      width: innerWidth,
      height: innerHeight,
      devicePixelRatio,
      visualViewport: { width: visualViewport?.width, height: visualViewport?.height, scale: visualViewport?.scale }
    },
    language: root.lang,
    dataset: { ...root.dataset, ...document.body.dataset },
    font: style.font,
    fontFamily: style.fontFamily,
    fontSize: style.fontSize,
    themeVariables: Object.fromEntries(selectors.themeVariables.map((name) => [name, style.getPropertyValue(name)])),
    fontStatus: document.fonts.status,
    layers,
    workspace: workspace ? { rect: rectangle(workspace), scrollTop: workspace.scrollTop, scrollHeight: workspace.scrollHeight, clientHeight: workspace.clientHeight, scrollWidth: workspace.scrollWidth, clientWidth: workspace.clientWidth } : null,
    sections: Array.from(document.querySelectorAll(selectors.sections), (section) => ({ heading: section.querySelector(".settings-section-title")?.textContent, rect: rectangle(section), ids: Array.from(section.querySelectorAll("[id]"), (element) => element.id), backdropFilter: getComputedStyle(section).backdropFilter })),
    focus: document.activeElement ? { id: document.activeElement.id, rect: rectangle(document.activeElement) } : null,
    animations: document.getAnimations().map((animation) => ({ currentTime: animation.currentTime, playState: animation.playState }))
  };
}

function install(selectors) {
  const samples = [];
  const onResize = () => samples.push({ type: "resize", nowMs: performance.now(), width: innerWidth, height: innerHeight, devicePixelRatio });
  const onScroll = (event) => {
    if (event.target instanceof Element && event.target.matches(selectors.workspace)) samples.push({ type: "scroll", nowMs: performance.now(), top: event.target.scrollTop });
  };
  const onFocus = (event) => samples.push({ type: "focus", nowMs: performance.now(), id: event.target instanceof Element ? event.target.id : null });
  window.addEventListener("resize", onResize);
  document.addEventListener("scroll", onScroll, true);
  document.addEventListener("focusin", onFocus);
  Reflect.set(window, selectors.observer, () => {
    window.removeEventListener("resize", onResize);
    document.removeEventListener("scroll", onScroll, true);
    document.removeEventListener("focusin", onFocus);
    Reflect.deleteProperty(window, selectors.observer);
    return { timeOriginMs: performance.timeOrigin, samples };
  });
}

/** @param {Electron.WebContents} contents */
export function rendererSnapshot(contents) {
  return contents.executeJavaScript(`(${snapshot.toString()})(${JSON.stringify(DOM)}, ${JSON.stringify(AUTOMATION)})`);
}

/** @param {Electron.WebContents} contents */
export function installRendererObserver(contents) {
  return contents.executeJavaScript(`(${install.toString()})(${JSON.stringify(DOM)})`);
}

/** @param {Electron.WebContents} contents */
export function removeRendererObserver(contents) {
  return contents.executeJavaScript(`window[${JSON.stringify(DOM.observer)}]?.()`);
}

/** @param {Electron.WebContents} contents @param {string} marker */
export async function clockMarker(contents, marker) {
  const beforeNs = process.hrtime.bigint().toString();
  const renderer = await contents.executeJavaScript(`(() => { const entry = performance.mark(${JSON.stringify(marker)}); performance.clearMarks(${JSON.stringify(marker)}); return { timeOriginMs: performance.timeOrigin, nowMs: entry.startTime }; })()`);
  return { marker, beforeNs, afterNs: process.hrtime.bigint().toString(), renderer };
}

/** @param {Electron.WebContents} contents @param {number} step */
export function scrollWorkspace(contents, step) {
  return contents.executeJavaScript(`(() => { const el = document.querySelector(${JSON.stringify(DOM.workspace)}); if (!el) return null; el.scrollTop += ${JSON.stringify(step)}; return { top: el.scrollTop, max: el.scrollHeight - el.clientHeight }; })()`);
}
