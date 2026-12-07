/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SPLASH_LOGO_VIEWPORT_PERCENT, SPLASH_LOGO_SIZE_PROPERTY } from "../../config/settings/splash/splash";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { ROOT_ID } from "../../config/ui/document";
import { SPLASH_BRIDGE_KEY, SPLASH_PRESENTATION } from "../../config/ipc/channels";
import type { SplashApi, SplashLogo, SplashResult } from "../../config/ipc/contract";
import { drawIconCrop } from "../client/icons/crop";
import { prepareSplashGif } from "../client/images/splash-gif";
import { openGif, decodeGifFrame } from "../client/icons/gif";
import { GIF_MIME, PNG_MIME, ICON_CROP } from "../../config/settings/image/application-icon";
import { cropGeometry } from "../../config/settings/image/icon-crop";
import { readBinaryChunks } from "../client/images/binary-read";

declare global {
  interface Window {
    [SPLASH_BRIDGE_KEY]: SplashApi;
  }
}

const root = document.getElementById(ROOT_ID);
if (!root) throw new ApplicationFailure({ id: "error.ui.root" });

const splash = window[SPLASH_BRIDGE_KEY];
document.documentElement.style.setProperty(SPLASH_LOGO_SIZE_PROPERTY, `min(${SPLASH_LOGO_VIEWPORT_PERCENT}vw, ${SPLASH_LOGO_VIEWPORT_PERCENT}vh)`);
let backgroundFailed = false;

function ready(result: SplashResult) {
  splash.ready(result, backgroundFailed);
}

async function stillGif(blob: Blob, index = 0): Promise<Blob> {
  const gif = await openGif(new File([blob], "", { type: GIF_MIME }));
  if (!gif) throw new ApplicationFailure({ id: "error.splash.image.invalid" });

  try {
    const frame = await decodeGifFrame(gif, index);
    if (!frame) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
    try {
      const canvas = document.createElement("canvas");
      canvas.width = frame.width;
      canvas.height = frame.height;
      const context = canvas.getContext("2d");
      if (!context) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
      context.drawImage(frame, 0, 0);
      const still = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, PNG_MIME));
      if (!still) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
      return still;
    } finally {
      frame.close();
    }
  } finally {
    gif.decoder.close();
  }
}

async function renderBackground(background: SplashLogo["background"]) {
  if (background.color) document.body.style.backgroundColor = background.color;
  if (!background.mime) return;

  let url: string | undefined;
  try {
    const buffer = await readBinaryChunks(background.byteLength, (offset) => splash.readBackground(offset));
    if (!buffer) throw new ApplicationFailure({ id: "error.splash.background.invalid" });
    const blob = new Blob([buffer], { type: background.mime });
    url = URL.createObjectURL(background.mime === GIF_MIME ? await stillGif(blob) : blob);
    const image = new Image();
    image.src = url;
    await image.decode();
    document.body.style.backgroundImage = `url("${url}")`;
    const source = url;
    window.addEventListener("pagehide", () => URL.revokeObjectURL(source), { once: true });
  } catch {
    if (url) URL.revokeObjectURL(url);
    backgroundFailed = true;
  }
}

function renderStatic(logo: string, size: number, result: SplashResult = SPLASH_PRESENTATION.static) {
  const image = new Image(size, size);
  image.className = "splash-logo";
  image.alt = "";
  image.src = logo;
  void image.decode().then(() => {
    root?.replaceChildren(image);
    ready(result);
  }, () => ready(SPLASH_PRESENTATION.failed));
}

function splashRasterSize() {
  return { width: Math.max(1, Math.round(window.innerWidth * window.devicePixelRatio)), height: Math.max(1, Math.round(window.innerHeight * window.devicePixelRatio)) };
}

async function renderLogo({ fallback, animation, size, dedicated, speed, repetition, syncReducedMotion }: SplashLogo) {
  if (dedicated) {
    let url: string | undefined;
    try {
      const buffer = await readBinaryChunks(dedicated.byteLength, (offset) => splash.read(offset));
      if (!buffer) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
      if (dedicated.animated) {
        const playback = await prepareSplashGif(buffer, speed, repetition, splash, syncReducedMotion, dedicated.crop ? { crop: dedicated.crop, target: dedicated.target, output: splashRasterSize() } : undefined);
        playback.canvas.className = dedicated.crop ? "splash-dedicated splash-dedicated--cropped" : "splash-dedicated";
        root?.replaceChildren(playback.canvas);
        ready(SPLASH_PRESENTATION.animated);
        return;
      }
      let blob = new Blob([buffer], { type: dedicated.mime });
      if (dedicated.mime === GIF_MIME && !dedicated.animated) {
        blob = await stillGif(blob, dedicated.frame);
      }
      if (dedicated.crop) {
        const bitmap = await createImageBitmap(blob);
        try {
          const canvas = document.createElement("canvas");
          const raster = splashRasterSize();
          canvas.width = raster.width;
          canvas.height = raster.height;
          if (!drawIconCrop(canvas, bitmap, dedicated.crop, dedicated.target)) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
          canvas.className = "splash-dedicated splash-dedicated--cropped";
          root?.replaceChildren(canvas);
          ready(SPLASH_PRESENTATION.static);
          return;
        } finally {
          bitmap.close();
        }
      }
      const source = URL.createObjectURL(blob);
      url = source;
      const image = new Image();
      image.src = source;
      await image.decode();
      window.addEventListener("pagehide", () => URL.revokeObjectURL(source), { once: true });
      image.className = "splash-dedicated";
      image.alt = "";
      root?.replaceChildren(image);
      ready(SPLASH_PRESENTATION.static);
    } catch {
      if (url) URL.revokeObjectURL(url);
      renderStatic(fallback, size, SPLASH_PRESENTATION.dedicatedFallback);
    }
    return;
  }

  if (!animation) {
    renderStatic(fallback, size);
    return;
  }

  try {
    const buffer = await readBinaryChunks(animation.byteLength, (offset) => splash.read(offset));
    if (!buffer) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

    const playback = await prepareSplashGif(buffer, speed, repetition, splash, syncReducedMotion);
    const { width, height } = cropGeometry(animation.metadata, animation.crop);
    const percent = (value: number) => `${100 * value / ICON_CROP.size}%`;
    const stage = document.createElement("div");
    stage.className = "splash-animation splash-logo";
    const style = { width: percent(width), height: percent(height), left: percent(ICON_CROP.size / 2 + animation.crop.offsetX), top: percent(ICON_CROP.size / 2 + animation.crop.offsetY), transform: `translate(-50%, -50%) rotate(${animation.crop.rotation}deg)` };
    Object.assign(playback.canvas.style, style);
    stage.append(playback.canvas);
    root?.replaceChildren(stage);
    ready(SPLASH_PRESENTATION.animated);
  } catch {
    renderStatic(fallback, size);
  }
}

void splash.logo().then(async (logo) => {
  await renderBackground(logo.background);
  await renderLogo(logo);
}).catch(() => ready(SPLASH_PRESENTATION.failed));
