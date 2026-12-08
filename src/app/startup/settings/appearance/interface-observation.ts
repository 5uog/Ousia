/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_FIELDS } from "../../../../config/settings/interface/presentation";
import { presentationApplicationMessages, presentationLabel, presentationValue } from "../../../../config/settings/interface/presentation-log";
import { SIDEBAR_FIELDS, sameSidebarField } from "../../../../config/settings/interface/sidebar";
import { sidebarApplicationMessages, sidebarLabel, sidebarValue } from "../../../../config/settings/interface/sidebar-log";
import { INTERFACE_FIELDS, isInterfaceObservation, sameInterfaceObservation } from "../../../../config/settings/interface/interface";
import type { InterfaceObservation } from "../../../../config/settings/interface/interface";
import { interfaceApplicationMessages, interfaceLabel, interfaceValue } from "../../../../config/settings/interface/interface-log";
import { DEFAULT_APPEARANCE } from "../../../../config/settings/appearance/defaults";
import type { Appearance } from "../../../../config/settings/appearance/appearance";
import { translate } from "../../../../config/shared/messages/catalog";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import type { LogAppender } from "../../../../config/event-stream/entry";

export function createInterfaceObservation(append: LogAppender, revision: () => number) {
  let projectedInterface: InterfaceObservation | null = null;
  let requestedSidebar: Appearance["sidebar"] | null = null;
  let appliedSidebar = { ...DEFAULT_APPEARANCE.sidebar };
  let requestedPresentation: Appearance["presentation"] | null = null;
  let requestedInterface: Appearance["typography"] | null = null;

  function confirmInterface(appearance: Appearance, appearanceRevision: number, observed: InterfaceObservation) {
    if (!isInterfaceObservation(observed)) throw new ApplicationFailure({ id: "error.invalid.request" });
    if (observed.revision !== appearanceRevision) return false;
    if (projectedInterface && sameInterfaceObservation(projectedInterface, observed)) return false;

    const logRevision = revision();
    const expected = appearance.typography;
    for (const key of INTERFACE_FIELDS) {
      if (observed.values[key] === expected[key]) continue;
      if (requestedInterface?.[key] === expected[key] && projectedInterface?.values[key] === observed.values[key]) continue;

      const value = observed.values[key];
      const detail = translate(appearance.language, {
        id: "diagnostic.appearance.projection",
        params: { expected: translate(appearance.language, interfaceValue(key, expected[key])), observed: value === null ? translate(appearance.language, { id: "diagnostic.interface.unavailable" }) : translate(appearance.language, interfaceValue(key, value)) }
      });
      append({
        id: "log.interface.failed",
        params: { setting: interfaceLabel(key) }
      }, "warning", detail, "renderer");
    }

    for (const message of interfaceApplicationMessages(expected, observed, projectedInterface)) append(message);

    const presentation = appearance.presentation;
    for (const key of PRESENTATION_FIELDS) {
      if (observed.presentation[key] === presentation[key]) continue;
      if (requestedPresentation?.[key] === presentation[key] && projectedInterface?.presentation[key] === observed.presentation[key]) continue;

      const value = observed.presentation[key];
      const detail = translate(appearance.language, {
        id: "diagnostic.appearance.projection",
        params: { expected: translate(appearance.language, presentationValue(key, presentation[key])), observed: value === null ? translate(appearance.language, { id: "diagnostic.interface.unavailable" }) : translate(appearance.language, presentationValue(key, value)) }
      });
      append({
        id: "log.interface.failed",
        params: { setting: presentationLabel(key) }
      }, "warning", detail, "renderer");
    }
    for (const message of presentationApplicationMessages(presentation, observed.presentation, projectedInterface?.presentation ?? null)) append(message);
    requestedPresentation = presentation;

    const sidebar = appearance.sidebar;
    for (const field of SIDEBAR_FIELDS) {
      if (observed.sidebar[field] !== false || (requestedSidebar && sameSidebarField(requestedSidebar, sidebar, field) && projectedInterface?.sidebar[field] === false)) continue;

      const detail = translate(appearance.language, {
        id: "diagnostic.appearance.projection",
        params: { expected: translate(appearance.language, sidebarValue(field, sidebar)), observed: translate(appearance.language, { id: "diagnostic.interface.unavailable" }) }
      });
      append({
        id: "log.interface.failed",
        params: { setting: sidebarLabel(field) }
      }, "warning", detail, "renderer");
    }

    for (const message of sidebarApplicationMessages(sidebar, observed.sidebar, appliedSidebar, projectedInterface?.sidebar ?? null)) append(message);
    for (const field of SIDEBAR_FIELDS) {
      if (observed.sidebar[field] !== false && observed.sidebar[field] !== null) appliedSidebar = { ...appliedSidebar, [field]: sidebar[field] };
    }

    requestedSidebar = sidebar;
    projectedInterface = observed;
    requestedInterface = expected;
    return revision() !== logRevision;
  }

  return confirmInterface;
}
