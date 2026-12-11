/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { popupOuterHeight } from "./popup-size";

import { settingsMenuEndPadding, settingsMenuPlacement } from "../../../config/ui/overlays/settings-menu";
import { POPUP_LAYOUT, popupAnchorVisible } from "../../../config/ui/overlays/popup";
import type { PopupDimensions } from "../../../config/ui/overlays/popup";
import { observePopup } from "./popup-observer";
import { projectPixelLength } from "../layout/dom-projection";
import type { GeometryMeasurements, GeometryRead } from "../layout/measurement-coordinator";

function menuEndPadding(element: HTMLElement, bounds: DOMRect, measurements: GeometryMeasurements): number | null {
  const item = element.firstElementChild;
  if (!item) return null;

  const row = measurements.rect(item);
  const style = measurements.style(element);

  const scale = bounds.width / Number.parseFloat(style.width);
  const padding = settingsMenuEndPadding(Number.parseFloat(style.paddingInlineEnd), scale, row.left - bounds.left, bounds.right - row.right);
  return padding === null || element.style.getPropertyValue("padding-inline-end") === `${padding}px` ? null : padding;
}

export function observeSettingsMenu(anchor: HTMLElement, element: HTMLElement, close: () => void) {
  let measured: PopupDimensions | undefined;
  let widthConstraint: number | undefined;
  let heightConstraint: number | undefined;

  return observePopup(anchor, element, (measurements, invalidate, dismiss) => {
    if (invalidate) measured = undefined;
    const viewport = measurements.viewport;
    const anchorBounds = measurements.rect(anchor);
    if (!popupAnchorVisible(anchorBounds, viewport)) return dismiss;

    const width = Math.max(0, viewport.width - POPUP_LAYOUT.margin * 2);
    const place: GeometryRead = (stage) => {
      measured ??= { width: stage.rect(element).width, height: popupOuterHeight(element) };
      const placement = settingsMenuPlacement(anchorBounds, viewport, measured);
      if (!placement) return dismiss;

      return () => {
        projectPixelLength(element.style, "left", placement.left);
        projectPixelLength(element.style, "top", placement.top);
        if (heightConstraint !== placement.maxHeight) {
          heightConstraint = placement.maxHeight;
          measured = undefined;
          projectPixelLength(element.style, "max-height", placement.maxHeight);
        }
      };
    };
    const measure: GeometryRead = (stage) => {
      if (measured) return place(stage);

      const bounds = stage.rect(element);
      const padding = menuEndPadding(element, bounds, stage);
      if (padding === null) return place(stage);

      return () => {
        projectPixelLength(element.style, "padding-inline-end", padding);
        return place;
      };
    };

    if (widthConstraint === width) return measure(measurements);

    return () => {
      widthConstraint = width;
      measured = undefined;
      projectPixelLength(element.style, "max-width", width);
      return measure;
    };
  }, close);
}
