/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { popupOuterHeight } from "./popup-size";

import { HELP_LAYOUT } from "../../../config/ui/overlays/help";
import { popupAnchorVisible } from "../../../config/ui/overlays/popup";
import { observePopup } from "./popup-observer";
import { projectPixelLength } from "../layout/dom-projection";
import type { GeometryRead } from "../layout/measurement-coordinator";

type HelpMeasurement = Readonly<{
  scrollHeight: number;
  width: number;
  height: number
}>;

export function observeHelp(anchor: HTMLElement, element: HTMLElement, close: () => void) {
  let measured: HelpMeasurement | undefined;
  let widthConstraint: number | undefined;
  let heightConstraint: number | undefined;

  return observePopup(anchor, element, (measurements, invalidate, dismiss) => {
    if (invalidate) measured = undefined;
    const rect = measurements.rect(anchor);
    const viewport = measurements.viewport;
    if (!popupAnchorVisible(rect, viewport)) return dismiss;

    const { margin, gap, maxWidth, minimumDimension } = HELP_LAYOUT;
    const above = rect.top - margin - gap;
    const below = viewport.height - rect.bottom - margin - gap;
    const width = Math.max(minimumDimension, Math.min(maxWidth, viewport.width - margin * 2));

    const measureHeight: GeometryRead = (stage) => {
      const scrollHeight = measured?.scrollHeight ?? popupOuterHeight(element);
      const upwards = below < scrollHeight && above > below;
      const height = Math.max(minimumDimension, upwards ? above : below);

      const place: GeometryRead = (finalStage) => {
        if (!measured) {
          const size = finalStage.rect(element);
          measured = { width: size.width, height: size.height, scrollHeight: popupOuterHeight(element) };
        }

        const left = Math.max(margin, Math.min(rect.left + (rect.width - measured.width) / 2, viewport.width - margin - measured.width));
        const top = Math.max(margin, upwards ? rect.top - measured.height - gap : rect.bottom + gap);
        return () => {
          projectPixelLength(element.style, "left", left);
          projectPixelLength(element.style, "top", top);
        };
      };

      if (heightConstraint === height) return place(stage);

      return () => {
        heightConstraint = height;
        measured = undefined;
        projectPixelLength(element.style, "max-height", height);
        return place;
      };
    };

    if (widthConstraint === width) return measureHeight(measurements);

    return () => {
      widthConstraint = width;
      measured = undefined;
      projectPixelLength(element.style, "max-width", width);
      return measureHeight;
    };
  }, close);
}
