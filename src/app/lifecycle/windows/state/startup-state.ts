/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import type { StartupWindowState } from "../../../../config/settings/desktop/window-behavior";
import { STARTUP_DEADLINE } from "../../../../config/app/desktop/window";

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
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;

      clearTimeout(timer);
      window.removeListener("enter-full-screen", finish);
      window.removeListener("maximize", finish);
      window.removeListener("minimize", finish);
      window.removeListener("restore", finish);
      window.removeListener("leave-full-screen", finish);
      window.removeListener("unmaximize", finish);
      window.removeListener("closed", finish);

      resolve(window.isDestroyed() ? null : windowState(window));
    };

    const timer = setTimeout(finish, STARTUP_DEADLINE);
    window.once("closed", finish);

    try {
      if (state === "fullscreen") {
        window.once("enter-full-screen", finish);
        window.setFullScreen(true);
      } else if (state === "maximized") {
        window.once("maximize", finish);
        window.maximize();
      } else if (state === "minimized") {
        window.once("minimize", finish);
        window.minimize();
      } else {
        if (window.isFullScreen()) {
          window.once("leave-full-screen", finish);
          window.setFullScreen(false);
        } else if (window.isMaximized()) {
          window.once("unmaximize", finish);
          window.unmaximize();
        } else {
          window.once("restore", finish);
          window.restore();
        }
      }

      if (state !== "fullscreen" && !window.isDestroyed() && windowState(window) === state) finish();
    } catch {
      finish();
    }
  });
}
