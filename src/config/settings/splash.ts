/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_ANIMATION_SPEED } from "./presentation";
import { SPLASH } from "../app/window";
import type { WindowRectangle, WindowSize } from "./window-geometry";

export const DEFAULT_SPLASH_GIF_SPEED = DEFAULT_ANIMATION_SPEED;
export const GIF_FRAME_TIMING = Object.freeze({ microsecondsPerMillisecond: 1000, defaultDelayMilliseconds: 100, minimumTimerMilliseconds: 1, maximumTimerMilliseconds: 2 ** 31 - 1 });

export function isSplashGifSpeed(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function splashFrameDelay(duration: number | null, speed: number): number {
  const milliseconds = duration === null ? GIF_FRAME_TIMING.defaultDelayMilliseconds : duration / GIF_FRAME_TIMING.microsecondsPerMillisecond;
  return Math.max(GIF_FRAME_TIMING.minimumTimerMilliseconds, milliseconds / speed);
}

export const DEFAULT_SPLASH_SIZE: WindowSize = Object.freeze({ width: SPLASH.size, height: SPLASH.size });

export function fitSplashSize(size: WindowSize, area: WindowRectangle): WindowSize {
  const scale = Math.min(1, area.width / size.width, area.height / size.height);
  return { width: Math.max(1, Math.floor(size.width * scale)), height: Math.max(1, Math.floor(size.height * scale)) };
}

export function splashLogoSize(size: WindowSize): number {
  return Math.max(1, Math.floor(Math.min(size.width, size.height) * SPLASH.logoSize / SPLASH.size));
}

export const SPLASH_IMAGE_FIELDS = ["splashImage", "splashBackgroundImage"] as const;
export type SplashImageField = (typeof SPLASH_IMAGE_FIELDS)[number];
export const SPLASH_BACKGROUND_MODES = ["transparent", "color", "image"] as const;
export type SplashBackgroundMode = (typeof SPLASH_BACKGROUND_MODES)[number];
export const DEFAULT_SPLASH_BACKGROUND_MODE: SplashBackgroundMode = "transparent";
export const DEFAULT_SPLASH_BACKGROUND_COLOR = "#000000";

export function isSplashBackgroundMode(value: unknown): value is SplashBackgroundMode {
  return SPLASH_BACKGROUND_MODES.some((mode) => mode === value);
}

export type SplashImageChange = Readonly<{
  field: SplashImageField;
  expectedRevision: number;
  data: Readonly<{ byteLength: number }> | null
}>;
