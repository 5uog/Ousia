/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SIDEBAR_FIELDS, SIDEBAR_LABELS, sameSidebarField } from "./sidebar";
import type { SidebarField, SidebarObservation, SidebarValues } from "./sidebar";
import type { InterfaceLabelReference, InterfaceValueReference, LogId, Message } from "../shared/messages/types";

export function sidebarLabel(field: SidebarField): InterfaceLabelReference {
  return { id: SIDEBAR_LABELS[field] };
}

export function sidebarValue(field: SidebarField, values: SidebarValues): InterfaceValueReference {
  switch (field) {
    case "autoCollapse": return { id: values.autoCollapse ? "ui.enabled" : "ui.disabled" };
    case "mode": return { id: `ui.sidebar.mode.${values.mode}` };
    case "placement": return { id: `ui.sidebar.placement.${values.placement}` };
    case "width": return {
      id: "ui.interface.pixels",
      params: { value: values.width }
    };
  }
}

export function sidebarMessages(previous: SidebarValues, current: SidebarValues): Message<LogId>[] {
  return SIDEBAR_FIELDS.filter((field) => !sameSidebarField(previous, current, field)).map((field) => ({
    id: "log.interface.saved",
    params: { setting: sidebarLabel(field), value: sidebarValue(field, current) }
  }));
}

export function sidebarApplicationMessages(expected: SidebarValues, observed: SidebarObservation, previous: SidebarValues, prior: SidebarObservation | null): Message<LogId>[] {
  const messages: Message<LogId>[] = [];

  for (const field of SIDEBAR_FIELDS) {
    const same = sameSidebarField(previous, expected, field);
    if (observed[field] === false || observed[field] === null) continue;
    if (same && prior?.[field] !== false) continue;

    if (field === "width" && typeof observed.width === "number" && observed.width !== expected.width) {
      messages.push({
        id: "log.sidebar.width.adjusted",
        params: {
          requested: sidebarValue(field, expected),
          effective: {
            id: "ui.interface.pixels",
            params: { value: observed.width }
          }
        }
      });
    } else {
      messages.push({
        id: "log.sidebar.applied",
        params: { setting: sidebarLabel(field), value: sidebarValue(field, expected) }
      });
    }
  }

  return messages;
}
