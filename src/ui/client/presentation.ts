/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_PROJECTION } from "../../config/ui/presentation";
import { isTooltipDelay } from "../../config/settings/presentation";
import type { PresentationObservation } from "../../config/settings/presentation";

export function observePresentation(root: HTMLElement): PresentationObservation {
  const shell = root.querySelector<HTMLElement>(PRESENTATION_PROJECTION.shell);
  const contextHelp = shell?.dataset.contextHelp;
  const tooltips = shell?.dataset.tooltips;
  const delay = Number(shell?.dataset.tooltipDelay);
  return { statusBar: Boolean(root.querySelector(PRESENTATION_PROJECTION.statusBar)), tooltips: tooltips === undefined ? null : tooltips === "true", tooltipDelay: isTooltipDelay(delay) ? delay : null, contextHelp: contextHelp === undefined ? null : contextHelp === "true" };
}
