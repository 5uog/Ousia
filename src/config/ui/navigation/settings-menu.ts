/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { POPUP_LAYOUT, popupAnchorVisible } from "../presentation/popup";
import type { PopupAnchor, PopupDimensions } from "../presentation/popup";

export const SETTINGS_MENU_LAYOUT = Object.freeze({
  // Chromium layout units resolve to sixty-fourths of a CSS pixel.
  edgeTolerance: 1 / 64,

  checkedItem: '[aria-checked="true"]',
  item: "button"
});

export function settingsMenuEndPadding(padding: number, scale: number, startInset: number, endInset: number): number | null {
  if (!Number.isFinite(padding) || !Number.isFinite(scale) || scale <= 0) return null;

  const correction = (startInset - endInset) / scale;
  if (!Number.isFinite(correction) || Math.abs(correction) <= SETTINGS_MENU_LAYOUT.edgeTolerance) return null;

  return Math.max(0, padding + correction);
}

export function settingsMenuPlacement(anchor: PopupAnchor, viewport: PopupDimensions, menu: PopupDimensions) {
  const { margin, gap } = POPUP_LAYOUT;
  if (!popupAnchorVisible(anchor, viewport)) return null;

  const below = Math.max(0, viewport.height - anchor.bottom - margin - gap);
  const above = Math.max(0, anchor.top - margin - gap);
  const upwards = menu.height > below && above > below;
  const maxHeight = upwards ? above : below;
  if (maxHeight === 0) return null;

  const height = Math.min(menu.height, maxHeight);
  const left = Math.max(margin, Math.min(anchor.right - menu.width, viewport.width - margin - menu.width));
  const top = Math.max(margin, upwards ? anchor.top - gap - height : anchor.bottom + gap);

  return { left, top, maxHeight };
}
