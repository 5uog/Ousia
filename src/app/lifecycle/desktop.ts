/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, BrowserWindow, Menu, nativeImage, session } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { APP_FILES, DEVELOPMENT_RESTART, ICON_DIRECTORY, PRODUCT } from "../../config/app/paths";
import { translate } from "../../config/shared/messages/catalog";
import { COMPOSITOR_SETTLE, SPLASH, WINDOW } from "../../config/app/window";
import { SPLASH_DURATION } from "../../config/settings/appearance";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import type { Application } from "../startup/composition";
import { registerIpc } from "../ipc/register";
import { createTray } from "./tray";
import { deferredSignal, waitForStartup } from "./readiness";
import { showSplash } from "./splash";
import { delay, fade } from "./animation";

export async function startDesktop(application: Application, onFailure: (error: unknown) => void) {
  const defaultIcon = nativeImage.createFromPath(join(app.getAppPath(), ICON_DIRECTORY, `${PRODUCT.name}.png`));
  if (defaultIcon.isEmpty()) throw new ApplicationFailure({ id: "error.app.icon" });
  const icon = () => application.applicationIconImage() ?? defaultIcon;
  Menu.setApplicationMenu(null);
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  let current: BrowserWindow | null = null;
  let quitting = false;
  let restartDevelopment = false;
  let opening = false;
  let startupSplash: Awaited<ReturnType<typeof showSplash>> | undefined;
  const html = join(__dirname, APP_FILES.html);
  const url = pathToFileURL(html).href;
  function quit() {
    app.quit();
  }
  function restart() {
    if (quitting) return;
    restartDevelopment = !app.isPackaged && process.argv.includes(DEVELOPMENT_RESTART.launchArgument);
    if (!restartDevelopment) app.relaunch();
    app.quit();
  }
  async function reveal() {
    if (quitting) return;
    if (opening) {
      if (startupSplash && !startupSplash.window.isDestroyed()) startupSplash.window.showInactive();
      return;
    }
    if (current && !current.isDestroyed()) {
      current.setSkipTaskbar(!application.snapshot().appearance.showTaskbar);
      if (current.isMinimized()) current.restore();
      current.show();
      current.focus();
      return;
    }
    opening = true;
    try {
      const { showSplash: enabled, splashMinimumSeconds } = application.snapshot().appearance;
      if (enabled) startupSplash = await showSplash(icon());
      const minimumElapsed = startupSplash ? startupSplash.shown.then(() => delay(splashMinimumSeconds * SPLASH_DURATION.millisecondsPerSecond)) : Promise.resolve();
      if (quitting) return;
      await openWindow(startupSplash, minimumElapsed);
    } catch (error) {
      if (!quitting) throw error;
    } finally {
      if (startupSplash && !startupSplash.window.isDestroyed()) startupSplash.window.destroy();
      startupSplash = undefined;
      opening = false;
    }
  }
  async function openWindow(splash: Awaited<ReturnType<typeof showSplash>> | undefined, minimumElapsed: Promise<void>) {
    const window = new BrowserWindow({
      ...WINDOW,
      title: PRODUCT.name,
      icon: icon(),
      show: false,
      opacity: 0,
      skipTaskbar: true,
      webPreferences: { preload: join(__dirname, APP_FILES.preload), contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false }
    });
    current = window;
    let ready = false;
    let initialized = false;
    const rendererReady = deferredSignal();
    const dispose = registerIpc(window, url, application, quit, restart, rendererReady.notify);
    let showTaskbar = application.snapshot().appearance.showTaskbar;
    let currentIcon = icon();
    const unsubscribeAppearance = application.subscribe(({ appearance }) => {
      if (window.isDestroyed()) return;
      if (appearance.showTaskbar !== showTaskbar) {
        showTaskbar = appearance.showTaskbar;
        if (ready) window.setSkipTaskbar(!showTaskbar);
      }
      const nextIcon = icon();
      if (nextIcon !== currentIcon) {
        window.setIcon(nextIcon);
        currentIcon = nextIcon;
      }
    });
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
      const diagnostic = JSON.stringify(details);
      application.log({ id: "log.renderer.failed" }, "error", diagnostic);
      console.error(translate(application.snapshot().appearance.language, { id: "log.renderer.failed" }), diagnostic);
      if (initialized && !window.isDestroyed()) window.destroy();
    });
    window.on("close", (event) => {
      if (quitting || !ready) return;
      event.preventDefault();
      window.hide();
    });
    window.once("closed", () => {
      unsubscribeAppearance();
      dispose();
      if (current === window) {
        current = null;
        application.setVisible(false);
        application.log({ id: "log.window.closed" });
      }
    });
    application.log({ id: "log.window.open" });
    function canReveal() {
      if (quitting) return false;
      if (window.isDestroyed()) throw new ApplicationFailure({ id: "error.app.startup_closed" });
      return true;
    }
    try {
      const painted = new Promise<void>((resolve) => window.once("ready-to-show", resolve));
      await waitForStartup(window, () => [window.loadFile(html), painted, rendererReady.promise]);
      await minimumElapsed;
      if (!canReveal()) return;
      initialized = true;
      window.showInactive();
      await delay(COMPOSITOR_SETTLE);
      if (!canReveal()) return;
      await Promise.all([fade(window, 0, 1, SPLASH.mainFadeIn), ...(splash ? [fade(splash.window, 1, 0, SPLASH.fadeOut)] : [])]);
      if (!canReveal()) return;
      window.setOpacity(1);
      window.setSkipTaskbar(!showTaskbar);
      window.show();
      window.focus();
      ready = true;
      application.log({ id: "log.window.ready" });
      console.info(translate(application.snapshot().appearance.language, { id: "log.window.ready" }));
    } catch (error) {
      if (!window.isDestroyed()) window.destroy();
      if (!quitting) throw error;
    }
  }
  const revealWindow = () => {
    void reveal().catch(onFailure);
  };
  const disposeTray = createTray(icon, application, revealWindow);
  const beforeQuit = () => {
    quitting = true;
  };
  app.on("before-quit", beforeQuit);
  app.on("activate", revealWindow);
  app.on("second-instance", revealWindow);
  app.once("will-quit", (event) => {
    if (restartDevelopment) event.preventDefault();
    app.removeListener("before-quit", beforeQuit);
    app.removeListener("activate", revealWindow);
    app.removeListener("second-instance", revealWindow);
    disposeTray();
    if (startupSplash && !startupSplash.window.isDestroyed()) startupSplash.window.destroy();
    if (current && !current.isDestroyed()) current.destroy();
    if (restartDevelopment) setImmediate(() => app.exit(DEVELOPMENT_RESTART.exitCode));
  });
  await reveal();
}
