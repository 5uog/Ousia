/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { settingsMenuEndPadding, settingsMenuPlacement } from "../../../config/ui/navigation/settings-menu";
import { POPUP_LAYOUT } from "../../../config/ui/presentation/popup";
import { projectPixelLength } from "./style-projection";

function alignMenuInsets(element: HTMLElement, bounds: DOMRect): DOMRect {
  const item = element.firstElementChild;
  if (!item) return bounds;

  const row = item.getBoundingClientRect();
  const style = getComputedStyle(element);
  const scale = bounds.width / Number.parseFloat(style.width);
  const padding = settingsMenuEndPadding(Number.parseFloat(style.paddingInlineEnd), scale, row.left - bounds.left, bounds.right - row.right);
  if (padding === null || element.style.getPropertyValue("padding-inline-end") === `${padding}px`) return bounds;

  projectPixelLength(element.style, "padding-inline-end", padding);
  return element.getBoundingClientRect();
}

export function projectSettingsMenu(anchor: HTMLElement, element: HTMLElement): boolean {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  projectPixelLength(element.style, "max-width", Math.max(0, viewport.width - POPUP_LAYOUT.margin * 2));
  const anchorBounds = anchor.getBoundingClientRect();
  const bounds = alignMenuInsets(element, element.getBoundingClientRect());
  const placement = settingsMenuPlacement(anchorBounds, viewport, { width: bounds.width, height: element.scrollHeight + element.offsetHeight - element.clientHeight });
  if (!placement) return false;

  projectPixelLength(element.style, "left", placement.left);
  projectPixelLength(element.style, "top", placement.top);
  projectPixelLength(element.style, "max-height", placement.maxHeight);

  return true;
}
