/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, BrowserWindow, Menu, nativeImage, session } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP_FILES, ICON_DIRECTORY, PRODUCT } from "../../config/app/paths";
import { WINDOW } from "../../config/app/window";
import { ApplicationFailure, diagnosticOf } from "../../config/shared/messages/failure";
import type { Application } from "../startup/composition";
import { registerIpc } from "../ipc/register";
import { createTray } from "./tray";

export function startDesktop(application: Application) {
  const icon = nativeImage.createFromPath(join(app.getAppPath(), ICON_DIRECTORY, `${PRODUCT.name}.png`));
  if (icon.isEmpty()) throw new ApplicationFailure({ id: "error.app.icon" });
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  let current: BrowserWindow | null = null;
  let quitting = false;
  const html = join(__dirname, APP_FILES.html);
  const url = pathToFileURL(html).href;
  function quit() {
    app.quit();
  }
  function restart() {
    app.relaunch();
    app.quit();
  }
  function reveal() {
    if (quitting) return;
    if (current && !current.isDestroyed()) {
      if (current.isMinimized()) current.restore();
      current.show();
      current.focus();
      return;
    }
    const window = new BrowserWindow({
      ...WINDOW,
      title: PRODUCT.name,
      icon,
      show: false,
      webPreferences: { preload: join(__dirname, APP_FILES.preload), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false }
    });
    current = window;
    const dispose = registerIpc(window, url, application, quit, restart);
    const updateVisibility = () => application.setVisible(window.isVisible() && !window.isMinimized());
    window.on("show", updateVisibility);
    window.on("hide", updateVisibility);
    window.on("minimize", updateVisibility);
    window.on("restore", updateVisibility);
    window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
    window.webContents.on("will-navigate", (event) => event.preventDefault());
    window.webContents.on("will-redirect", (event) => event.preventDefault());
    window.webContents.on("will-attach-webview", (event) => event.preventDefault());
    window.webContents.on("render-process-gone", (_event, details) => {
      if (quitting) return;
      application.log({ id: "log.renderer.failed" }, "error", JSON.stringify(details));
      if (!window.isDestroyed()) window.destroy();
    });
    window.on("close", (event) => {
      if (quitting) return;
      event.preventDefault();
      window.hide();
    });
    window.once("closed", () => {
      dispose();
      if (current === window) {
        current = null;
        application.setVisible(false);
        application.log({ id: "log.window.closed" });
      }
    });
    window.once("ready-to-show", () => {
      if (!window.isDestroyed()) window.show();
    });
    application.log({ id: "log.window.open" });
    void window.loadFile(html).catch((error: unknown) => {
      application.log({ id: "log.renderer.failed" }, "error", diagnosticOf(error));
      if (!window.isDestroyed()) window.destroy();
    });
  }
  const disposeTray = createTray(icon, application, reveal);
  const beforeQuit = () => {
    quitting = true;
  };
  app.on("before-quit", beforeQuit);
  app.on("activate", reveal);
  app.on("second-instance", reveal);
  app.once("will-quit", () => {
    app.removeListener("before-quit", beforeQuit);
    app.removeListener("activate", reveal);
    app.removeListener("second-instance", reveal);
    disposeTray();
    if (current && !current.isDestroyed()) current.destroy();
  });
  reveal();
}
