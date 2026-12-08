/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "./platform";

export const CHROMIUM_FEATURE_SWITCH = Object.freeze({ enabled: "enable-features", disabled: "disable-features" });
export const CHROMIUM_COMPOSITING = Object.freeze({ reuseRenderPasses: "AllowUndamagedNonrootRenderPassToSkip", bufferQueue: "BufferQueue" });

export function compositingFeatures(platform: string): readonly string[] {
  if (platform === DESKTOP_PLATFORMS.windows) return [CHROMIUM_COMPOSITING.reuseRenderPasses, CHROMIUM_COMPOSITING.bufferQueue];

  return platform === DESKTOP_PLATFORMS.linux ? [CHROMIUM_COMPOSITING.reuseRenderPasses] : [];
}
