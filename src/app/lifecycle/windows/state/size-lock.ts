/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";

export type ResizeWindow = Pick<BrowserWindow, "isDestroyed" | "isResizable" | "setResizable" | "isMaximized" | "isMinimized" | "isFullScreen">;

export function createWindowSizeLock(currentWindow: () => ResizeWindow | null) {
  function normalWindow() {
    const window = currentWindow();
    return window && !window.isDestroyed() && !window.isMaximized() && !window.isMinimized() && !window.isFullScreen() ? window : null;
  }

  function read() {
    const window = normalWindow();
    return window ? !window.isResizable() : null;
  }

  function apply(locked: boolean) {
    const window = normalWindow();
    if (!window) return undefined;

    if (window.isResizable() === locked) window.setResizable(!locked);

    return normalWindow() === window ? !window.isResizable() : undefined;
  }

  return { apply, read };
}
