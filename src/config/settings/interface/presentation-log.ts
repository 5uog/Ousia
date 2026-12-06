/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_PRESENTATION, PRESENTATION_FIELDS, PRESENTATION_LABELS } from "./presentation";
import type { PresentationField, PresentationValues, PresentationObservation } from "./presentation";
import type { InterfaceLabelReference, InterfaceValueReference, LogId, Message } from "../../shared/messages/types";

export function presentationLabel(key: PresentationField): InterfaceLabelReference {
  return { id: PRESENTATION_LABELS[key] };
}

export function presentationValue(key: PresentationField, value: PresentationValues[PresentationField]): InterfaceValueReference {
  if (key === "pageTransition" && (value === "none" || value === "fade" || value === "slide")) return { id: `ui.interface.pageTransition.${value}` };
  if (key === "scrollbars" && (value === "auto" || value === "always")) return { id: `ui.interface.scrollbars.${value}` };
  if (key === "animationSpeed" && typeof value === "number") return {
    id: "ui.interface.multiplier",
    params: { value }
  };
  if (key === "tooltipDelay" && typeof value === "number") return {
    id: "ui.interface.milliseconds",
    params: { value }
  };

  return { id: value ? "ui.enabled" : "ui.disabled" };
}

export function presentationMessages(previous: PresentationValues, current: PresentationValues): Message<LogId>[] {
  return PRESENTATION_FIELDS.filter((key) => previous[key] !== current[key]).map((key) => ({
    id: "log.interface.saved",
    params: { setting: presentationLabel(key), value: presentationValue(key, current[key]) }
  }));
}

export function presentationApplicationMessages(expected: PresentationValues, observed: PresentationObservation, previous: PresentationObservation | null): Message<LogId>[] {
  return PRESENTATION_FIELDS.filter((key) => observed[key] === expected[key] && (previous ? previous[key] : DEFAULT_PRESENTATION[key]) !== expected[key]).map((key) => ({
    id: "log.interface.applied",
    params: { setting: presentationLabel(key), value: presentationValue(key, expected[key]) }
  }));
}
