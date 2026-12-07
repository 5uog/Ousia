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
import { readReducedMotion, subscribeReducedMotion } from "../presentation/system-motion";
import { SPLASH_PLAYBACK } from "../../../config/ipc/channels";

export async function prepareSplashGif(buffer: ArrayBuffer, speed: number, repetition: SplashGifRepetition, api: SplashApi, syncReducedMotion: boolean, editing?: Readonly<{
  crop: Readonly<Crop>;
  target: ImageDimensions;
  output: ImageDimensions
}>) {
  const source = await openGif(new File([buffer], "", { type: GIF_MIME }));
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
  let started = false;
  let announced = false;
  let decoding = false;
  let pendingDelay = 0;
  let index = 0;
  let passes = 0;
  const passLimit = splashGifPasses(repetition, source.decoder.tracks.selectedTrack?.repetitionCount ?? 0);
  let unsubscribe: (() => void) | undefined;
  let unsubscribeMotion: (() => void) | undefined;

  function paused(): boolean {
    return syncReducedMotion && readReducedMotion();
  }

  function cancelTimer() {
    if (timer === undefined) return;
    window.clearTimeout(timer);
    timer = undefined;
  }

  function close() {
    if (closed) return;
    closed = true;
    cancelTimer();
    unsubscribe?.();
    unsubscribeMotion?.();
    window.removeEventListener("pagehide", close);
    source?.decoder.close();
  }

  async function draw(frameIndex: number, initial = false): Promise<number | null> {
    if (!source || !context) throw new ApplicationFailure({ id: "error.app.icon.invalid" });
    const frame = await decodeTimedGifFrame(source, frameIndex);
    if (!frame) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

    try {
      if (closed || (!initial && paused())) return null;

      if (editing) {
        if (!drawIconCrop(canvas, frame.bitmap, editing.crop, editing.target)) throw new ApplicationFailure({ id: "error.splash.image.invalid" });
      } else {
        context.clearRect(0, 0, canvas.width, canvas.height);
        context.drawImage(frame.bitmap, 0, 0);
      }
      return splashFrameDelay(frame.duration, speed);
    } finally {
      frame.bitmap.close();
    }
  }

  function schedule(delay: number) {
    pendingDelay = delay;
    if (closed || !started || paused() || decoding || timer !== undefined) return;

    const interval = Math.min(delay, GIF_FRAME_TIMING.maximumTimerMilliseconds);
    timer = window.setTimeout(() => {
      timer = undefined;
      if (closed || paused()) return;
      if (delay > interval) schedule(delay - interval);
      else void advance();
    }, interval);

    if (!announced) {
      announced = true;
      api.playback(SPLASH_PLAYBACK.started);
    }
  }

  async function advance() {
    if (!source || closed || paused()) return;
    const wraps = index + 1 === source.metadata.frameCount;
    if (wraps && passes + 1 >= passLimit) {
      close();
      return;
    }

    const next = wraps ? 0 : index + 1;
    decoding = true;
    try {
      const delay = await draw(next);
      if (delay !== null) {
        index = next;
        if (wraps) passes += 1;
        pendingDelay = delay;
      }
    } catch (error) {
      if (!closed) api.playback(SPLASH_PLAYBACK.failed, diagnosticOf(error));
      close();
    } finally {
      decoding = false;
      schedule(pendingDelay);
    }
  }

  try {
    const firstDelay = await draw(index, true);
    if (firstDelay === null) throw new ApplicationFailure({ id: "error.app.icon.invalid" });

    pendingDelay = firstDelay;
    window.addEventListener("pagehide", close, { once: true });
    if (syncReducedMotion) unsubscribeMotion = subscribeReducedMotion(() => {
      if (paused()) cancelTimer();
      else schedule(pendingDelay);
    });
    unsubscribe = api.onStart(() => {
      if (closed || started) return;
      started = true;
      schedule(pendingDelay);
    });
    return { canvas, close };
  } catch (error) {
    close();
    throw error;
  }
}
