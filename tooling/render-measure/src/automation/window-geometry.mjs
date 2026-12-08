/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { AUTOMATION } from "../../config/automation.mjs";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";

/** @param {number} start @param {number} available @param {number} size @param {number} margin @param {boolean} leading @param {boolean} trailing */
function positionAxis(start, available, size, margin, leading, trailing) {
  const center = start + Math.floor((available - size) / 2);
  const inset = Math.min(margin, Math.floor(available / 2));
  if (leading) return Math.max(center, start + inset);
  if (trailing) return Math.min(center, start + available - inset - size);
  return center;
}

/** @param {Electron.Rectangle} area @param {number[]} minimum @param {number} scaleFactor @param {string | null} [edge] */
export function measurementWindowBounds(area, minimum, scaleFactor, edge = null) {
  const [minWidth, minHeight] = minimum;
  const width = Math.max(minWidth, Math.floor(area.width * AUTOMATION.windowFraction));
  const height = Math.max(minHeight, Math.floor(area.height * AUTOMATION.windowFraction));
  const margin = Math.ceil((NATIVE_DRAG.dragAmplitudePx + NATIVE_DRAG.dragHitScanPx) / scaleFactor);
  const parts = edge?.split("-") ?? [];

  return { x: positionAxis(area.x, area.width, width, margin, parts.includes("left"), parts.includes("right")), y: positionAxis(area.y, area.height, height, margin, parts.includes("top"), parts.includes("bottom")), width, height };
}
