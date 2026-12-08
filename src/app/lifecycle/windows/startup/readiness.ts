/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow, Event, RenderProcessGoneDetails } from "electron";
import { STARTUP_DEADLINE } from "../../../../config/app/desktop/window";
import { ApplicationFailure, diagnosticOf } from "../../../../config/shared/messages/failure";

export function deferredSignal() {
  let notify: () => void = () => undefined;
  let fail: () => void = () => undefined;
  const promise = new Promise<void>((resolve, reject) => {
    notify = resolve;
    fail = () => reject(new ApplicationFailure({ id: "error.app.readiness" }));
  });

  return { promise, notify, fail };
}

export async function waitForStartup(window: BrowserWindow, tasks: () => Promise<unknown>[]) {
  const contents = window.webContents;
  let rejectStartup: (reason: ApplicationFailure) => void = () => undefined;
  const failure = new Promise<never>((_resolve, reject) => {
    rejectStartup = reject;
  });
  const closed = () => rejectStartup(new ApplicationFailure({ id: "error.app.startup_closed" }));
  const timeout = () => rejectStartup(new ApplicationFailure({ id: "error.app.startup_timeout" }));
  const preloadFailed = (_event: Event, _path: string, error: Error) => rejectStartup(new ApplicationFailure({ id: "error.app.preload" }, diagnosticOf(error)));
  const rendererFailed = (_event: Event, details: RenderProcessGoneDetails) => rejectStartup(new ApplicationFailure({ id: "error.app.renderer" }, JSON.stringify(details)));

  window.once("closed", closed);
  contents.once("preload-error", preloadFailed);
  contents.once("render-process-gone", rendererFailed);
  const timer = setTimeout(timeout, STARTUP_DEADLINE);

  try {
    await Promise.race([Promise.all(tasks()), failure]);
  } catch (error) {
    if (error instanceof ApplicationFailure) throw error;
    throw new ApplicationFailure({ id: "error.app.readiness" }, diagnosticOf(error));
  } finally {
    clearTimeout(timer);
    window.removeListener("closed", closed);
    if (!contents.isDestroyed()) {
      contents.removeListener("preload-error", preloadFailed);
      contents.removeListener("render-process-gone", rendererFailed);
    }
  }
}
