/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const POPUP_LAYOUT = Object.freeze({ margin: 10, gap: 6 });

export type PopupAnchor = Readonly<{
  left: number;
  right: number;
  top: number;
  bottom: number
}>;

export type PopupDimensions = Readonly<{
  width: number;
  height: number
}>;

export function popupAnchorVisible(anchor: PopupAnchor, viewport: PopupDimensions): boolean {
  return anchor.bottom > 0 && anchor.top < viewport.height && anchor.right > 0 && anchor.left < viewport.width;
}
