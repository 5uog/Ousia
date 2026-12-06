/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_PROJECTION } from "../../../config/ui/presentation/presentation";

const preference = window.matchMedia(PRESENTATION_PROJECTION.reducedMotionQuery);

export function readReducedMotion(): boolean {
  return preference.matches;
}

export function subscribeReducedMotion(update: () => void): () => void {
  preference.addEventListener("change", update);

  return () => preference.removeEventListener("change", update);
}
