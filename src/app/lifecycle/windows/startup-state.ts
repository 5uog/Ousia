/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import type { StartupWindowState } from "../../../config/settings/window-behavior";
import { STARTUP_DEADLINE } from "../../../config/app/window";

export function windowState(window: BrowserWindow): StartupWindowState {
  if (window.isFullScreen()) return "fullscreen";
  if (window.isMinimized()) return "minimized";
  if (window.isMaximized()) return "maximized";
  return "normal";
}

export function applyStartupWindowState(window: BrowserWindow, state: StartupWindowState): Promise<StartupWindowState | null> {
  if (window.isDestroyed()) return Promise.resolve(null);
  if (windowState(window) === state) return Promise.resolve(state);

  return new Promise((resolve) => {
    const event = state === "fullscreen" ? "enter-full-screen" : state === "maximized" ? "maximize" : state === "minimized" ? "minimize" : "restore";
    const finish = () => {
      clearTimeout(timer);
      window.removeListener(event, finish);
      window.removeListener("closed", finish);
      resolve(window.isDestroyed() ? null : windowState(window));
    };
    const timer = setTimeout(finish, STARTUP_DEADLINE);
    window.once(event, finish);
    window.once("closed", finish);
    try {
      if (state === "fullscreen") window.setFullScreen(true);
      else if (state === "maximized") window.maximize();
      else if (state === "minimized") window.minimize();
      else window.restore();
      if (windowState(window) === state) finish();
    } catch {
      finish();
    }
  });
}
