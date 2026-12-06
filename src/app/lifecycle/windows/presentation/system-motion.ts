/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { systemPreferences } from "electron";
import { motionScale, motionSuppressed } from "../../../../config/settings/interface/presentation";
import type { PresentationValues } from "../../../../config/settings/interface/presentation";

export function nativeMotionScale(values: PresentationValues, active = true): number {
  const reducedMotion = values.syncReducedMotion && systemPreferences.getAnimationSettings().prefersReducedMotion;
  return motionScale(values, motionSuppressed(values, active, reducedMotion));
}
