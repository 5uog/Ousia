/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DESKTOP_PLATFORMS } from "./platform";

export const CHROMIUM_FEATURE_SWITCH = Object.freeze({ enabled: "enable-features", disabled: "disable-features" });
export const CHROMIUM_COMPOSITING = Object.freeze({ reuseRenderPasses: "AllowUndamagedNonrootRenderPassToSkip" });

export function compositingFeatures(platform: string): readonly string[] {
  return platform === DESKTOP_PLATFORMS.windows || platform === DESKTOP_PLATFORMS.linux ? [CHROMIUM_COMPOSITING.reuseRenderPasses] : [];
}
