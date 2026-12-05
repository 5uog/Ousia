/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../../../config/shared/messages/failure";
import { BrowserWindow, ipcMain, screen } from "electron";
import type { IpcMainEvent, NativeImage } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DESKTOP_PLATFORMS } from "../../../config/app/platform";
import { APP_FILES } from "../../../config/app/paths";
import { SPLASH, SPLASH_WINDOW, WINDOW_OPACITY, WINDOW_SECURITY } from "../../../config/app/window";
import { SPLASH_DURATION } from "../../../config/settings/appearance";
import { SPLASH_IPC, SPLASH_PRESENTATION } from "../../../config/ipc/channels";
import type { SplashLogo, SplashPresentation } from "../../../config/ipc/contract";
import { GIF_TRANSFER_CHUNK_BYTES, ICON_CROP } from "../../../config/settings/application-icon";
import type { WindowRectangle } from "../../../config/settings/window-geometry";
import type { IconAnimation } from "../../../config/settings/application-icon";
import { constrainCrop } from "../../../config/settings/icon-crop";
import { trustedSender } from "../../ipc/sender";
import { protectWindow } from "./security";
import { delay, fade } from "./animation";
import { canPositionWindow } from "./platform";
import { deferredSignal, waitForStartup } from "./readiness";

export interface StartupSplash {
  window: BrowserWindow;
  shown: Promise<void>;
  minimumElapsed: Promise<void>;
  presentation: SplashPresentation;
  gifRequested: boolean;
  minimumSeconds: number;
}

function splashPosition(area: WindowRectangle) {
  const bounds = screen.getDisplayMatching(area).bounds;
  return { x: Math.round(bounds.x + (bounds.width - SPLASH.size) / 2), y: Math.round(bounds.y + (bounds.height - SPLASH.size) / 2) };
}

export function positionSplash(window: BrowserWindow, area: WindowRectangle) {
  if (window.isDestroyed() || !canPositionWindow()) return;

  const { x, y } = splashPosition(area);
  const [currentX, currentY] = window.getPosition();
  if (currentX !== x || currentY !== y) window.setPosition(x, y);
}

export async function showSplash(icon: NativeImage, minimumSeconds: number, area: WindowRectangle, animation: IconAnimation | null = null): Promise<StartupSplash> {
  const position = canPositionWindow() ? splashPosition(area) : {};
  const window = new BrowserWindow({
    width: SPLASH.size,
    height: SPLASH.size,
    ...position,
    show: false,
    ...SPLASH_WINDOW,
    skipTaskbar: process.platform === DESKTOP_PLATFORMS.windows,
    webPreferences: { preload: join(__dirname, APP_FILES.splashPreload), ...WINDOW_SECURITY }
  });

  window.setOpacity(WINDOW_OPACITY.transparent);
  protectWindow(window);

  const file = join(__dirname, APP_FILES.splash);
  const url = pathToFileURL(file).href;
  const signal = deferredSignal();
  const painted = new Promise<void>((resolve) => window.once("ready-to-show", resolve));
  const gif = animation && animation.metadata.frameCount > 1 && animation.data.byteLength > 0 && animation.data.byteLength <= ICON_CROP.maxSourceBytes ? animation : null;
  const logo: SplashLogo = { fallback: icon.resize({ width: SPLASH.logoSize, height: SPLASH.logoSize, quality: "best" }).toDataURL(), animation: gif ? { byteLength: gif.data.byteLength, metadata: gif.metadata, crop: constrainCrop(gif.metadata, gif.crop) } : null };

  ipcMain.handle(SPLASH_IPC.logo, (event, ...args: unknown[]) => {
    if (!trustedSender(window, url, event) || args.length !== 0)
      throw new ApplicationFailure({ id: "error.invalid.request" });

    return logo;
  });

  ipcMain.handle(SPLASH_IPC.read, (event, ...args: unknown[]) => {
    const offset = args[0];
    if (!trustedSender(window, url, event) || args.length !== 1 || !gif || typeof offset !== "number" || !Number.isSafeInteger(offset) || offset < 0 || offset >= gif.data.byteLength || offset % GIF_TRANSFER_CHUNK_BYTES !== 0)
      throw new ApplicationFailure({ id: "error.invalid.request" });

    return gif.data.slice(offset, Math.min(offset + GIF_TRANSFER_CHUNK_BYTES, gif.data.byteLength));
  });

  const readiness: {
    settled: boolean;
    presentation: SplashPresentation | null
  } = { settled: false, presentation: null };

  function ready(event: IpcMainEvent, ...args: unknown[]) {
    if (!trustedSender(window, url, event) || args.length !== 1 || readiness.settled) return;

    const result = args[0];
    if (result !== SPLASH_PRESENTATION.static && result !== SPLASH_PRESENTATION.animated && result !== SPLASH_PRESENTATION.failed) return;
    if (result === SPLASH_PRESENTATION.animated && !gif) return;

    readiness.settled = true;

    if (result === SPLASH_PRESENTATION.failed) signal.fail();
    else {
      readiness.presentation = result;
      signal.notify();
    }
  }

  ipcMain.on(SPLASH_IPC.ready, ready);

  try {
    await waitForStartup(window, () => [window.loadFile(file), painted, signal.promise]);

    const presentation = readiness.presentation;
    if (!presentation) throw new ApplicationFailure({ id: "error.app.readiness" });

    if (canPositionWindow()) window.showInactive();
    else window.show();

    const minimumElapsed = delay(minimumSeconds * SPLASH_DURATION.millisecondsPerSecond);
    return { window, shown: fade(window, WINDOW_OPACITY.transparent, WINDOW_OPACITY.opaque, SPLASH.fadeIn), minimumElapsed, presentation, gifRequested: animation !== null, minimumSeconds };
  } catch (error) {
    if (!window.isDestroyed()) window.destroy();
    throw error;
  } finally {
    ipcMain.removeHandler(SPLASH_IPC.logo);
    ipcMain.removeHandler(SPLASH_IPC.read);
    ipcMain.removeListener(SPLASH_IPC.ready, ready);
  }
}
