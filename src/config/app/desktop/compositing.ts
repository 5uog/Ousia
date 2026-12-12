/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "../../../constants/desktop-platform";
import { CHROMIUM_COMPOSITING } from "../../../constants/chromium";

export function compositingFeatures(platform: string): readonly string[] {
  const activation = CHROMIUM_COMPOSITING.bypassOutdatedSurfaceActivation;
  if (platform === DESKTOP_PLATFORMS.windows) return [CHROMIUM_COMPOSITING.reuseRenderPasses, CHROMIUM_COMPOSITING.bufferQueue, activation];
  if (platform === DESKTOP_PLATFORMS.linux) return [CHROMIUM_COMPOSITING.reuseRenderPasses, activation];

  return platform === DESKTOP_PLATFORMS.mac ? [activation] : [];
}
