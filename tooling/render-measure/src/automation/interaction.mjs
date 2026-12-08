/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/* global document */

import { setTimeout as delay } from "node:timers/promises";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE, DOM } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";

function searchField(selectors) {
  const field = /** @type {HTMLInputElement | null} */ (document.querySelector(selectors.searchInput));
  const label = document.querySelector(selectors.themeLabel)?.textContent?.trim();
  if (!field || !label) return null;
  field.focus();
  field.select();
  return label;
}

function selectResult(selectors, label) {
  if (!document.querySelector(selectors.searchOpen)) return false;
  const result = Array.from(document.querySelectorAll(selectors.searchResult)).find((button) => button.querySelector(selectors.searchResultLabel)?.textContent === label);
  if (!result) return false;
  /** @type {HTMLElement} */ (result).click();
  return true;
}

function searchState(selectors, workspaceSelector) {
  const target = document.getElementById(selectors.searchTarget);
  const workspace = document.querySelector(workspaceSelector);
  if (!target || !workspace) return null;
  const rect = target.getBoundingClientRect(), viewport = workspace.getBoundingClientRect();
  return { focus: document.activeElement?.id, scrollTop: workspace.scrollTop, rect: rect.toJSON(), workspace: viewport.toJSON(), visible: rect.top >= viewport.top && rect.bottom <= viewport.bottom && rect.left >= viewport.left && rect.right <= viewport.right, popupOpen: Boolean(document.querySelector(selectors.searchOpen)) };
}

function resetWorkspace(selectors, workspaceSelector) {
  const workspace = document.querySelector(workspaceSelector);
  const field = /** @type {HTMLInputElement | null} */ (document.querySelector(selectors.searchInput));
  field?.blur();
  /** @type {HTMLElement | null} */ (document.activeElement)?.blur?.();
  if (workspace) workspace.scrollTop = 0;
}

function evaluate(contents, operation, ...args) {
  return contents.executeJavaScript(`(${operation.toString()})(...${JSON.stringify(args)})`);
}

async function waitFor(predicate, stage, signal) {
  const deadline = Date.now() + AUTOMATION.readyTimeoutMs;
  while (Date.now() < deadline) {
    signal.throwIfAborted();
    const result = await predicate();
    if (result) return result;
    await delay(CAPTURE.startupPollMs, undefined, { signal });
  }
  throw new Error(messages.errorText("tooling.render_measure.unavailable", stage));
}

/** @param {Electron.WebContents} contents @param {AbortSignal} signal */
export async function openSearch(contents, signal) {
  const label = await evaluate(contents, searchField, AUTOMATION);
  if (!label) throw new Error(messages.errorText("tooling.render_measure.invalid", "search field"));
  await contents.insertText(label);
  await waitFor(async () => (await evaluate(contents, searchState, AUTOMATION, DOM.workspace))?.popupOpen, "search popup", signal);
  return label;
}

/** @param {Electron.WebContents} contents @param {AbortSignal} signal */
export async function searchAndFocus(contents, signal) {
  await evaluate(contents, resetWorkspace, AUTOMATION, DOM.workspace);
  const before = await evaluate(contents, searchState, AUTOMATION, DOM.workspace);
  const label = await openSearch(contents, signal);
  await waitFor(() => evaluate(contents, selectResult, AUTOMATION, label), "search result", signal);
  const after = await waitFor(async () => {
    const result = await evaluate(contents, searchState, AUTOMATION, DOM.workspace);
    return result?.focus === AUTOMATION.searchTarget && result.visible ? result : null;
  }, "search focus and scroll", signal);
  return { before, after };
}

/** @param {Electron.WebContents} contents */
export async function clearInteraction(contents) {
  await evaluate(contents, resetWorkspace, AUTOMATION, DOM.workspace);
}
