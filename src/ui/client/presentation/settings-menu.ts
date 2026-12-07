/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { settingsMenuEndPadding, settingsMenuPlacement } from "../../../config/ui/navigation/settings-menu";
import { POPUP_LAYOUT } from "../../../config/ui/presentation/popup";
import { projectPixelLength } from "./style-projection";

function alignMenuInsets(element: HTMLElement): void {
  const item = element.firstElementChild;
  if (!item) return;

  const bounds = element.getBoundingClientRect();
  const row = item.getBoundingClientRect();
  const style = getComputedStyle(element);
  const scale = bounds.width / Number.parseFloat(style.width);
  const padding = settingsMenuEndPadding(Number.parseFloat(style.paddingInlineEnd), scale, row.left - bounds.left, bounds.right - row.right);
  if (padding !== null) projectPixelLength(element.style, "padding-inline-end", padding);
}

export function projectSettingsMenu(anchor: HTMLElement, element: HTMLElement): boolean {
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  projectPixelLength(element.style, "max-width", Math.max(0, viewport.width - POPUP_LAYOUT.margin * 2));
  alignMenuInsets(element);

  const bounds = element.getBoundingClientRect();
  const placement = settingsMenuPlacement(anchor.getBoundingClientRect(), viewport, { width: bounds.width, height: element.scrollHeight + element.offsetHeight - element.clientHeight });
  if (!placement) return false;

  projectPixelLength(element.style, "left", placement.left);
  projectPixelLength(element.style, "top", placement.top);
  projectPixelLength(element.style, "max-height", placement.maxHeight);

  return true;
}
