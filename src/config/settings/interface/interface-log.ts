/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_FONT, DEFAULT_INTERFACE, DEFAULT_NUMERIC_FONT, isUiDensity, numericFontFamily, INTERFACE_FIELDS, INTERFACE_LABELS } from "./interface";
import type { InterfaceField, InterfaceObservation, InterfaceValues } from "./interface";
import type { InterfaceLabelReference, InterfaceValueReference, LogId, Message } from "../../shared/messages/types";

export function interfaceLabel(key: InterfaceField): InterfaceLabelReference {
  return { id: INTERFACE_LABELS[key] };
}

export function interfaceValue(key: InterfaceField, value: InterfaceValues[InterfaceField]): InterfaceValueReference {
  switch (key) {
    case "uiScale": return {
      id: "ui.interface.percent",
      params: { value: Number(value) }
    };
    case "fontSize": return {
      id: "ui.interface.pixels",
      params: { value: Number(value) }
    };
    case "numericFont": {
      if (value === DEFAULT_NUMERIC_FONT) return { id: "ui.interface.fontDefault" };
      if (value === "monospace" || value === "proportional") return { id: `ui.interface.numericFont.${value}` };
      return {
        id: "ui.interface.fontName",
        params: { value: numericFontFamily(String(value)) ?? String(value) }
      };
    }
    case "density": return { id: `ui.interface.density.${isUiDensity(value) ? value : DEFAULT_INTERFACE.density}` };
    case "fontFamily": return value === DEFAULT_FONT ? { id: "ui.interface.fontDefault" } : {
      id: "ui.interface.fontName",
      params: { value: String(value) }
    };
  }
}

export function interfaceMessages(previous: InterfaceValues, current: InterfaceValues): Message<LogId>[] {
  return INTERFACE_FIELDS.filter((key) => previous[key] !== current[key]).map((key) => ({
    id: "log.interface.saved",
    params: { setting: interfaceLabel(key), value: interfaceValue(key, current[key]) }
  }));
}

export function interfaceApplicationMessages(expected: InterfaceValues, observed: InterfaceObservation, previous: InterfaceObservation | null) {
  const messages: Message<LogId>[] = [];
  for (const key of INTERFACE_FIELDS) {
    if (observed.values[key] !== expected[key]) continue;
    const before = previous ? previous.values[key] : DEFAULT_INTERFACE[key];
    if (before === expected[key]) continue;

    messages.push({
      id: "log.interface.applied",
      params: { setting: interfaceLabel(key), value: interfaceValue(key, expected[key]) }
    });
  }

  return messages;
}
