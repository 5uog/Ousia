/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { drawIconCrop } from "../icons/crop";
import type { Crop } from "../../../config/settings/image/application-icon";
import type { ImageDimensions } from "../../../config/settings/image/icon-crop";
import { GIF_MIME } from "../../../config/settings/image/application-icon";
import { GIF_FRAME_TIMING, splashFrameDelay, splashGifPasses } from "../../../config/settings/splash/splash";
import type { SplashGifRepetition } from "../../../config/settings/splash/splash";
import { ApplicationFailure, diagnosticOf } from "../../../config/shared/messages/failure";
import { decodeTimedGifFrame, openGif } from "../icons/gif";
import type { SplashApi } from "../../../config/ipc/contract";
import { SPLASH_PLAYBACK } from "../../../config/ipc/channels";

export async function prepareSplashGif(chunks: ArrayBuffer[], speed: number, repetition: SplashGifRepetition, api: SplashApi, editing?: Readonly<{
  crop: Readonly<Crop>;
  target: ImageDimensions;
  output: ImageDimensions
}>) {
  const source = await openGif(new File(chunks, "", { type: GIF_MIME }));
  if (!source) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

  const canvas = document.createElement("canvas");
  canvas.width = editing?.output.width ?? source.metadata.width;
  canvas.height = editing?.output.height ?? source.metadata.height;
  const context = canvas.getContext("2d");
  if (!context) {
    source.decoder.close();
    throw new ApplicationFailure({ id: "error.app.icon.invalid" });
  }

  let closed = false;
  let timer: number | undefined;
  let index = 0;
  let passes = 0;
  const passLimit = splashGifPasses(repetition, source.decoder.tracks.selectedTrack?.repetitionCount ?? 0);
  let unsubscribe: (() => void) | undefined;

  function close() {
    if (closed) return;
    closed = true;
    if (timer !== undefined) window.clearTimeout(timer);
    unsubscribe?.();
    window.removeEventListener("pagehide", close);
    source?.decoder.close();
  }

  async function draw(frameIndex: number): Promise<number> {
    if (!source || !context) throw new ApplicationFailure({ id: "error.app.icon.invalid" });
    const frame = await decodeTimedGifFrame(source, frameIndex);
    if (!frame) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

    try {
      if (!closed) {
        if (editing) {
          if (!drawIconCrop(canvas, frame.bitmap, editing.crop, editing.target)) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
        } else {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.drawImage(frame.bitmap, 0, 0);
        }
      }
      return splashFrameDelay(frame.duration, speed);
    } finally {
      frame.bitmap.close();
    }
  }

  function schedule(delay: number) {
    if (closed) return;
    const interval = Math.min(delay, GIF_FRAME_TIMING.maximumTimerMilliseconds);
    timer = window.setTimeout(() => {
      if (closed) return;
      if (delay > interval) schedule(delay - interval);
      else void advance();
    }, interval);
  }

  async function advance() {
    if (!source || closed) return;
    try {
      if (index + 1 === source.metadata.frameCount) {
        passes += 1;
        if (passes >= passLimit) {
          close();
          return;
        }
        index = 0;
      } else index += 1;

      const delay = await draw(index);
      if (!closed) schedule(delay);
    } catch (error) {
      if (!closed) api.playback(SPLASH_PLAYBACK.failed, diagnosticOf(error));
      close();
    }
  }

  try {
    const firstDelay = await draw(index);
    window.addEventListener("pagehide", close, { once: true });
    unsubscribe = api.onStart(() => {
      if (closed) return;
      schedule(firstDelay);
      api.playback(SPLASH_PLAYBACK.started);
    });
    return { canvas, close };
  } catch (error) {
    close();
    throw error;
  }
}
