/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SPLASH } from "../app/window";
import type { WindowRectangle, WindowSize } from "./window-geometry";

export const DEFAULT_SPLASH_SIZE: WindowSize = Object.freeze({ width: SPLASH.size, height: SPLASH.size });

export function fitSplashSize(size: WindowSize, area: WindowRectangle): WindowSize {
  const scale = Math.min(1, area.width / size.width, area.height / size.height);
  return { width: Math.max(1, Math.floor(size.width * scale)), height: Math.max(1, Math.floor(size.height * scale)) };
}

export function splashLogoSize(size: WindowSize): number {
  return Math.max(1, Math.floor(Math.min(size.width, size.height) * SPLASH.logoSize / SPLASH.size));
}

export type SplashImageChange = Readonly<{
  expectedRevision: number;
  data: Readonly<{ byteLength: number }> | null
}>;
