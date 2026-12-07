/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { HELP_LAYOUT } from "../../../config/ui/presentation/help";
import { popupAnchorVisible } from "../../../config/ui/presentation/popup";
import { projectPixelLength } from "./style-projection";

export function projectHelp(anchor: HTMLElement, element: HTMLElement): boolean {
  const rect = anchor.getBoundingClientRect();
  const viewport = { width: window.innerWidth, height: window.innerHeight };
  if (!popupAnchorVisible(rect, viewport)) return false;

  const { margin, gap, maxWidth, minimumDimension } = HELP_LAYOUT;
  const above = rect.top - margin - gap;
  const below = viewport.height - rect.bottom - margin - gap;
  projectPixelLength(element.style, "max-width", Math.max(minimumDimension, Math.min(maxWidth, viewport.width - margin * 2)));
  const upwards = below < element.scrollHeight && above > below;

  projectPixelLength(element.style, "max-height", Math.max(minimumDimension, upwards ? above : below));
  const size = element.getBoundingClientRect();
  projectPixelLength(element.style, "left", Math.max(margin, Math.min(rect.left + (rect.width - size.width) / 2, viewport.width - margin - size.width)));
  projectPixelLength(element.style, "top", Math.max(margin, upwards ? rect.top - size.height - gap : rect.bottom + gap));

  return true;
}
