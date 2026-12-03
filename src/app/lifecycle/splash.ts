/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../../config/shared/messages/failure";
import { BrowserWindow, ipcMain, screen } from "electron";
import type { IpcMainEvent, NativeImage } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP_FILES } from "../../config/app/paths";
import { SPLASH } from "../../config/app/window";
import { SPLASH_DURATION } from "../../config/settings/appearance";
import { SPLASH_IPC } from "../../config/ipc/channels";
import { trustedSender } from "../ipc/sender";
import { delay, fade } from "./animation";
import { deferredSignal, waitForStartup } from "./readiness";

export interface StartupSplash {
  window: BrowserWindow;
  shown: Promise<void>;
  minimumElapsed: Promise<void>;
}

export async function showSplash(icon: NativeImage, minimumSeconds: number): Promise<StartupSplash> {
  const bounds = screen.getPrimaryDisplay().bounds;
  const window = new BrowserWindow({
    width: SPLASH.size,
    height: SPLASH.size,
    x: Math.round(bounds.x + (bounds.width - SPLASH.size) / 2),
    y: Math.round(bounds.y + (bounds.height - SPLASH.size) / 2),
    show: false,
    frame: false,
    transparent: true,
    backgroundColor: "#00000000",
    hasShadow: false,
    resizable: false,
    movable: false,
    minimizable: false,
    maximizable: false,
    fullscreenable: false,
    skipTaskbar: true,
    focusable: false,
    alwaysOnTop: true,
    webPreferences: { preload: join(__dirname, APP_FILES.splashPreload), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false }
  });

  window.setOpacity(0);
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  window.webContents.on("will-redirect", (event) => event.preventDefault());
  window.webContents.on("will-attach-webview", (event) => event.preventDefault());

  const file = join(__dirname, APP_FILES.splash);
  const url = pathToFileURL(file).href;
  const signal = deferredSignal();
  const painted = new Promise<void>((resolve) => window.once("ready-to-show", resolve));
  const logo = icon.resize({ width: SPLASH.logoSize, height: SPLASH.logoSize, quality: "best" }).toDataURL();
  ipcMain.handle(SPLASH_IPC.logo, (event, ...args: unknown[]) => {
    if (!trustedSender(window, url, event) || args.length !== 0)
      throw new ApplicationFailure({ id: "error.invalid.request" });
    return logo;
  });

  function ready(event: IpcMainEvent, ...args: unknown[]) {
    if (!trustedSender(window, url, event) || args.length !== 1 || typeof args[0] !== "boolean") return;
    if (args[0]) signal.notify();
    else signal.fail();
  }

  ipcMain.on(SPLASH_IPC.ready, ready);

  try {
    await waitForStartup(window, () => [window.loadFile(file), painted, signal.promise]);
    window.showInactive();
    const minimumElapsed = delay(minimumSeconds * SPLASH_DURATION.millisecondsPerSecond);
    return { window, shown: fade(window, 0, 1, SPLASH.fadeIn), minimumElapsed };
  } catch (error) {
    if (!window.isDestroyed()) window.destroy();
    throw error;
  } finally {
    ipcMain.removeHandler(SPLASH_IPC.logo);
    ipcMain.removeListener(SPLASH_IPC.ready, ready);
  }
}
