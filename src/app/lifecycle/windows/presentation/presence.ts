/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app } from "electron";
import type { BrowserWindow, NativeImage } from "electron";
import { DESKTOP_PLATFORMS } from "../../../../config/app/desktop/platform";

const mac = process.platform === DESKTOP_PLATFORMS.mac;
let pendingDock = Promise.resolve();

export function setDockVisibility(visible: boolean) {
  const dock = app.dock;
  if (!mac || !dock) return Promise.resolve();

  pendingDock = pendingDock.catch(() => undefined).then(async () => {
    if (visible && !dock.isVisible()) await dock.show();
    if (!visible && dock.isVisible()) dock.hide();
  });

  return pendingDock;
}

export function setWindowPresence(window: BrowserWindow, visible: boolean) {
  if (process.platform === DESKTOP_PLATFORMS.windows) window.setSkipTaskbar(!visible);
  return setDockVisibility(visible);
}

export function setDesktopIcon(window: BrowserWindow, icon: NativeImage) {
  if (mac) app.dock?.setIcon(icon);
  else window.setIcon(icon);
}
