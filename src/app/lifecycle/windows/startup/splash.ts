/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { MILLISECONDS_PER_SECOND } from "../../../../config/shared/units";

import { DIAGNOSTIC_LIMIT } from "../../../../config/event-stream/logging";
import { decodeSplashImage } from "../../../../config/settings/splash/splash-image";
import { decodeBackgroundAsset } from "../../../../config/settings/theme/theme-background";
import { GIF_MIME } from "../../../../config/settings/image/application-icon";
import type { Appearance } from "../../../../config/settings/appearance/appearance";
import { ApplicationFailure, diagnosticOf } from "../../../../config/shared/messages/failure";
import { BrowserWindow, ipcMain, screen } from "electron";
import type { BrowserWindowConstructorOptions, IpcMainEvent, NativeImage } from "electron";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { DESKTOP_PLATFORMS } from "../../../../config/app/desktop/platform";
import { APP_FILES } from "../../../../config/app/paths";
import { SPLASH, SPLASH_WINDOW, WINDOW_OPACITY, WINDOW_SECURITY } from "../../../../config/app/desktop/window";
import { SPLASH_DURATION } from "../../../../config/settings/appearance/appearance";
import { SPLASH_IPC, SPLASH_PRESENTATION, SPLASH_PLAYBACK, SPLASH_EVENT_FIELDS } from "../../../../config/ipc/channels";
import type { SplashLogo, SplashPresentation } from "../../../../config/ipc/contract";
import { IMAGE_TRANSFER_CHUNK_BYTES } from "../../../../config/settings/image/binary-transfer";
import { fitSplashSize, splashLogoSize, splashCropTarget, DEFAULT_SPLASH_SIZE, DEFAULT_SPLASH_BACKGROUND_COLOR, DEFAULT_SPLASH_BACKGROUND_MODE, DEFAULT_SPLASH_GIF_SPEED, DEFAULT_SPLASH_GIF_REPETITION } from "../../../../config/settings/splash/splash";
import type { SplashBackgroundMode, SplashGifRepetition } from "../../../../config/settings/splash/splash";
import type { WindowSize } from "../../../../config/settings/desktop/window-geometry";
import type { WindowRectangle } from "../../../../config/settings/desktop/window-geometry";
import type { IconAnimation } from "../../../../config/settings/image/application-icon";
import { constrainCrop } from "../../../../config/settings/image/icon-crop";
import { isNonnegativeInteger } from "../../../../config/shared/validation";
import { readBinaryChunk } from "../../../ipc/services/images/binary-transfer";
import { trustedSender } from "../../../ipc/sender";
import { protectWindow } from "../security";
import { delay, fade } from "../presentation/animation";
import { nativeMotionScale } from "../presentation/system-motion";
import { DEFAULT_PRESENTATION } from "../../../../config/settings/interface/presentation";
import { canPositionWindow } from "../state/platform";
import { deferredSignal, waitForStartup } from "./readiness";

export interface StartupSplash {
  window: BrowserWindow;
  requestedSize: WindowSize;
  shown: Promise<void>;
  minimumElapsed: Promise<void>;
  presentation: SplashPresentation;
  gifRequested: boolean;
  dedicatedRequested: boolean;
  dedicatedFailure: string | null;
  fixedFrame: number | null;
  backgroundMode: SplashBackgroundMode;
  backgroundFailure: string | null;
  speed: number;
  repetition: SplashGifRepetition;
  playback: {
    started: boolean;
    failed: boolean;
    diagnostic: string | null
  };
}

function splashPosition(area: WindowRectangle, size: WindowSize) {
  const bounds = screen.getDisplayMatching(area).workArea;
  return { x: Math.round(bounds.x + (bounds.width - size.width) / 2), y: Math.round(bounds.y + (bounds.height - size.height) / 2) };
}

export function positionSplash(window: BrowserWindow, area: WindowRectangle, requestedSize?: WindowSize) {
  if (window.isDestroyed() || !canPositionWindow()) return;

  const bounds = window.getBounds();
  const size = fitSplashSize(requestedSize ?? bounds, screen.getDisplayMatching(area).workArea);
  const { x, y } = splashPosition(area, size);

  if (bounds.width !== size.width || bounds.height !== size.height) window.setSize(size.width, size.height);
  const [currentX, currentY] = window.getPosition();
  if (currentX !== x || currentY !== y) window.setPosition(x, y);
}

export async function showSplash(icon: NativeImage, minimumSeconds: number, area: WindowRectangle, animation: IconAnimation | null = null, motion = 1, requestedSize = DEFAULT_SPLASH_SIZE, appearance?: Appearance, readAsset?: (id: string) => ArrayBuffer): Promise<StartupSplash> {
  const size = fitSplashSize(requestedSize, screen.getDisplayMatching(area).workArea);
  const logoSize = splashLogoSize(size);
  const position = canPositionWindow() ? splashPosition(area, size) : {};

  const backgroundMode = appearance?.splashBackgroundMode ?? DEFAULT_SPLASH_BACKGROUND_MODE;
  const color = appearance?.splashBackgroundColor ?? DEFAULT_SPLASH_BACKGROUND_COLOR;
  let backgroundFailure: string | null = null;
  let background: ReturnType<typeof decodeBackgroundAsset> = null;
  if (backgroundMode === "image" && appearance?.splashBackgroundImage && readAsset) {
    try {
      background = decodeBackgroundAsset(readAsset(appearance.splashBackgroundImage));
      if (!background) throw new ApplicationFailure({ id: "error.splash.background.invalid" });
    } catch (error) {
      backgroundFailure = diagnosticOf(error);
    }
  }

  let transparent = backgroundMode === "transparent";
  const options: BrowserWindowConstructorOptions = {
    ...size,
    ...position,
    show: false,
    ...SPLASH_WINDOW,
    skipTaskbar: process.platform === DESKTOP_PLATFORMS.windows,
    webPreferences: { preload: join(__dirname, APP_FILES.splashPreload), ...WINDOW_SECURITY }
  };

  let window: BrowserWindow;
  try {
    window = new BrowserWindow(transparent ? options : { ...options, transparent: false, backgroundColor: color });
  } catch (error) {
    if (!transparent) throw error;
    transparent = false;
    backgroundFailure = diagnosticOf(error);
    window = new BrowserWindow({ ...options, transparent: false, backgroundColor: color });
  }

  window.setOpacity(WINDOW_OPACITY.transparent);
  protectWindow(window);

  const file = join(__dirname, APP_FILES.splash);
  const url = pathToFileURL(file).href;
  const signal = deferredSignal();
  const painted = new Promise<void>((resolve) => window.once("ready-to-show", resolve));

  const dedicatedRequested = (appearance?.splashImage ?? null) !== null;
  let dedicatedFailure: string | null = null;
  let dedicated: ReturnType<typeof decodeSplashImage> = null;
  if (appearance?.splashImage && readAsset) {
    try {
      dedicated = decodeSplashImage(readAsset(appearance.splashImage));
      if (!dedicated) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
    } catch (error) {
      dedicatedFailure = diagnosticOf(error);
    }
  }

  const gifRequested = dedicated ? dedicated.mime === GIF_MIME && dedicated.metadata.frameCount > 1 && appearance?.playSplashGif === true : animation !== null && animation.metadata.frameCount > 1;
  const gif = !dedicated && gifRequested && animation && animation.data.byteLength > 0 ? animation : null;
  const data = dedicated?.data ?? gif?.data;

  const speed = appearance?.splashGifSpeed ?? DEFAULT_SPLASH_GIF_SPEED;
  const repetition = appearance?.splashGifRepetition ?? DEFAULT_SPLASH_GIF_REPETITION;
  const playback: StartupSplash["playback"] = { started: false, failed: false, diagnostic: null };
  const logo: SplashLogo = {
    syncReducedMotion: appearance?.presentation.syncReducedMotion ?? DEFAULT_PRESENTATION.syncReducedMotion,
    size: logoSize,
    speed,
    repetition,
    background: { color: transparent ? null : color, byteLength: background?.data.byteLength ?? 0, mime: background?.mime ?? null },
    dedicated: dedicated ? { byteLength: dedicated.data.byteLength, mime: dedicated.mime, animated: gifRequested, frame: dedicated.mime === GIF_MIME ? dedicated.frame : 0, crop: dedicated.crop, target: splashCropTarget(requestedSize) } : null,
    fallback: icon.resize({ width: logoSize, height: logoSize, quality: "best" }).toDataURL(),
    animation: gif ? { byteLength: gif.data.byteLength, metadata: gif.metadata, crop: constrainCrop(gif.metadata, gif.crop) } : null
  };

  ipcMain.handle(SPLASH_IPC.logo, (event, ...args: unknown[]) => {
    if (!trustedSender(window, url, event) || args.length !== 0)
      throw new ApplicationFailure({ id: "error.invalid.request" });

    return logo;
  });

  ipcMain.handle(SPLASH_IPC.read, (event, ...args: unknown[]) => {
    const offset = args[0];
    if (!trustedSender(window, url, event) || args.length !== 1 || !data || !isNonnegativeInteger(offset) || offset % IMAGE_TRANSFER_CHUNK_BYTES !== 0)
      throw new ApplicationFailure({ id: "error.invalid.request" });

    return readBinaryChunk(data, offset);
  });

  ipcMain.handle(SPLASH_IPC.background, (event, ...args: unknown[]) => {
    const offset = args[0];
    if (!trustedSender(window, url, event) || args.length !== 1 || !background || !isNonnegativeInteger(offset) || offset % IMAGE_TRANSFER_CHUNK_BYTES !== 0) throw new ApplicationFailure({ id: "error.invalid.request" });

    return readBinaryChunk(background.data, offset);
  });

  const readiness: {
    settled: boolean;
    presentation: SplashPresentation | null
  } = { settled: false, presentation: null };

  function ready(event: IpcMainEvent, ...args: unknown[]) {
    if (!trustedSender(window, url, event) || args.length !== SPLASH_EVENT_FIELDS.ready || typeof args[1] !== "boolean" || readiness.settled) return;

    const result = args[0];
    if (result !== SPLASH_PRESENTATION.static && result !== SPLASH_PRESENTATION.animated && result !== SPLASH_PRESENTATION.failed && result !== SPLASH_PRESENTATION.dedicatedFallback) return;
    if (result === SPLASH_PRESENTATION.animated && !gifRequested) return;

    readiness.settled = true;
    if (args[1] && backgroundFailure === null) backgroundFailure = "";

    if (result === SPLASH_PRESENTATION.failed) signal.fail();
    else {
      if (result === SPLASH_PRESENTATION.dedicatedFallback) {
        dedicatedFailure = "";
        readiness.presentation = SPLASH_PRESENTATION.static;
      } else readiness.presentation = result;
      signal.notify();
    }
  }

  ipcMain.on(SPLASH_IPC.ready, ready);

  function observePlayback(event: IpcMainEvent, ...args: unknown[]) {
    if (!trustedSender(window, url, event) || args.length !== SPLASH_EVENT_FIELDS.playback || readiness.presentation !== SPLASH_PRESENTATION.animated) return;

    if (args[0] === SPLASH_PLAYBACK.started) playback.started = true;
    if (args[0] === SPLASH_PLAYBACK.failed) {
      playback.failed = true;
      if (typeof args[1] === "string") playback.diagnostic = args[1].slice(0, DIAGNOSTIC_LIMIT);
    }
  }

  ipcMain.on(SPLASH_IPC.playback, observePlayback);
  window.once("closed", () => ipcMain.removeListener(SPLASH_IPC.playback, observePlayback));

  try {
    await waitForStartup(window, () => [window.loadFile(file), painted, signal.promise]);

    const presentation = readiness.presentation;
    if (!presentation) throw new ApplicationFailure({ id: "error.app.readiness" });

    if (canPositionWindow()) window.showInactive();
    else window.show();

    if (presentation === SPLASH_PRESENTATION.animated) window.webContents.send(SPLASH_IPC.start);

    const minimumElapsed = delay(minimumSeconds * MILLISECONDS_PER_SECOND);
    return { window, requestedSize, shown: fade(window, WINDOW_OPACITY.transparent, WINDOW_OPACITY.opaque, SPLASH.fadeIn * motion, undefined, () => appearance !== undefined && nativeMotionScale(appearance.presentation) === 0).then(() => undefined), minimumElapsed, presentation, gifRequested, dedicatedRequested, dedicatedFailure, fixedFrame: dedicated?.mime === GIF_MIME && !gifRequested ? dedicated.frame + 1 : null, backgroundMode, backgroundFailure, speed, repetition, playback };
  } catch (error) {
    if (!window.isDestroyed()) window.destroy();
    throw error;
  } finally {
    ipcMain.removeHandler(SPLASH_IPC.logo);
    ipcMain.removeHandler(SPLASH_IPC.read);
    ipcMain.removeHandler(SPLASH_IPC.background);
    ipcMain.removeListener(SPLASH_IPC.ready, ready);
  }
}
