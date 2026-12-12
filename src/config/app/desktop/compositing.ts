/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "../../../constants/desktop-platform";

export const CHROMIUM_FEATURE_SWITCH = Object.freeze({ enabled: "enable-features", disabled: "disable-features" });
export const CHROMIUM_COMPOSITING = Object.freeze({ reuseRenderPasses: "AllowUndamagedNonrootRenderPassToSkip", bufferQueue: "BufferQueue", bypassOutdatedSurfaceActivation: "BypassOutdatedSurfaceActivation" });

export function compositingFeatures(platform: string): readonly string[] {
  const activation = CHROMIUM_COMPOSITING.bypassOutdatedSurfaceActivation;
  if (platform === DESKTOP_PLATFORMS.windows) return [CHROMIUM_COMPOSITING.reuseRenderPasses, CHROMIUM_COMPOSITING.bufferQueue, activation];
  if (platform === DESKTOP_PLATFORMS.linux) return [CHROMIUM_COMPOSITING.reuseRenderPasses, activation];

  return platform === DESKTOP_PLATFORMS.mac ? [activation] : [];
}
