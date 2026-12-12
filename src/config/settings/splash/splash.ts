/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PERCENT_FACTOR, MICROSECONDS_PER_MILLISECOND } from "../../../constants/units";

import type { BinaryReference } from "../image/schemas/binary-transfer";
import { ICON_CROP } from "../image/application-icon";
import { DEFAULT_ANIMATION_SPEED } from "../interface/presentation";
import { SPLASH } from "../../app/desktop/window";
import type { WindowRectangle, WindowSize } from "../desktop/window-geometry";

export type SplashGifRepetition = "source" | "infinite" | number;
export const DEFAULT_SPLASH_GIF_REPETITION: SplashGifRepetition = "source";
export const SPLASH_GIF_REPETITION_MODES = ["source", "infinite", "once", "count"] as const;
export const SPLASH_GIF_COUNTS = Object.freeze({ once: 1, customInitial: 2, step: 1 });

export function isSplashGifRepetition(value: unknown): value is SplashGifRepetition {
  return value === "source" || value === "infinite" || (typeof value === "number" && Number.isSafeInteger(value) && value >= SPLASH_GIF_COUNTS.once);
}

export function splashGifPasses(value: SplashGifRepetition, sourceRepetitions: number): number {
  if (value === "infinite") return Infinity;
  if (value === "source") return sourceRepetitions === Infinity ? Infinity : Math.max(SPLASH_GIF_COUNTS.once, sourceRepetitions + 1);
  return value;
}

export const DEFAULT_SPLASH_GIF_SPEED = DEFAULT_ANIMATION_SPEED;
export const GIF_FRAME_TIMING = Object.freeze({ defaultDelayMilliseconds: 100, minimumTimerMilliseconds: 1, maximumTimerMilliseconds: 2 ** 31 - 1 });

export function isSplashGifSpeed(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

export function splashFrameDelay(duration: number | null, speed: number): number {
  const milliseconds = duration === null ? GIF_FRAME_TIMING.defaultDelayMilliseconds : duration / MICROSECONDS_PER_MILLISECOND;
  return Math.max(GIF_FRAME_TIMING.minimumTimerMilliseconds, milliseconds / speed);
}

export const SPLASH_LOGO_VIEWPORT_PERCENT = PERCENT_FACTOR * SPLASH.logoSize / SPLASH.size;
export const SPLASH_LOGO_SIZE_PROPERTY = "--splash-logo-size";
export const DEFAULT_SPLASH_SIZE: WindowSize = Object.freeze({ width: SPLASH.size, height: SPLASH.size });

export function fitSplashSize(size: WindowSize, area: WindowRectangle): WindowSize {
  const scale = Math.min(1, area.width / size.width, area.height / size.height);
  return { width: Math.max(1, Math.floor(size.width * scale)), height: Math.max(1, Math.floor(size.height * scale)) };
}

export function splashLogoSize(size: WindowSize): number {
  return Math.max(1, Math.floor(Math.min(size.width, size.height) * SPLASH.logoSize / SPLASH.size));
}

export function splashCropTarget(size: WindowSize): WindowSize {
  const scale = ICON_CROP.size / Math.max(size.width, size.height);
  return { width: Math.max(1, Math.round(size.width * scale)), height: Math.max(1, Math.round(size.height * scale)) };
}

export const SPLASH_IMAGE_FIELDS = ["splashImage", "splashBackgroundImage"] as const;
export type SplashImageField = (typeof SPLASH_IMAGE_FIELDS)[number];

export function isSplashImageField(value: unknown): value is SplashImageField {
  return SPLASH_IMAGE_FIELDS.some((field) => field === value);
}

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
  data: BinaryReference | null
}>;
