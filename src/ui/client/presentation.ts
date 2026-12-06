/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_PROJECTION } from "../../config/ui/presentation";
import type { PresentationObservation } from "../../config/settings/presentation";

export function observePresentation(root: HTMLElement): PresentationObservation {
  return { statusBar: Boolean(root.querySelector(PRESENTATION_PROJECTION.statusBar)) };
}
