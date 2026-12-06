/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NAVIGATION_DESTINATIONS, isNavigationDestination } from "../../ui/navigation/navigation-pages";
import type { NavigationDestination } from "../../ui/navigation/navigation-pages";
import type { NavigationDestinationReference } from "../../shared/messages/types";
import type { DesktopSettingId, DesktopValue } from "./desktop";
import { isWindowSize } from "./window-geometry";
import type { WindowSize } from "./window-geometry";
import { isStartupWindowState, isCloseBehavior, isTitleBarStyle } from "./window-behavior";
import { isConfirmationStyle } from "../../app/desktop/dialog";
import { FOLLOW_ACTIVE_OPACITY } from "../../app/desktop/window";
import type { DesktopLabelReference, DesktopLogValueReference, DesktopValueReference } from "../../shared/messages/types";

function dimensionsMessage(value: WindowSize): Extract<DesktopValueReference, {
  id: "ui.desktop.dimensions"
}> {
  return {
    id: "ui.desktop.dimensions",
    params: { width: value.width, height: value.height }
  };
}

function percentageMessage(value: number): Extract<DesktopValueReference, {
  id: "ui.desktop.opacity.percent"
}> {
  return {
    id: "ui.desktop.opacity.percent",
    params: { percent: value }
  };
}

export function navigationDestinationMessage(value: NavigationDestination): NavigationDestinationReference {
  const destination = NAVIGATION_DESTINATIONS.find(({ id }) => id === value)!;
  const label = { id: destination.label } as const;
  return typeof destination.intent === "string" ? label : {
    id: "ui.desktop.startupPage.category",
    params: { category: label }
  };
}

export function desktopValueMessage(value: DesktopValue, key?: DesktopSettingId): DesktopValueReference {
  if (value === "application" || (key === "confirmationStyle" && isConfirmationStyle(value))) return { id: `ui.desktop.confirmationStyle.${value}` };
  if (isNavigationDestination(value)) return navigationDestinationMessage(value);
  if ((key === "opacity" || key === "inactiveOpacity") && typeof value === "number") return percentageMessage(value);
  if (value === FOLLOW_ACTIVE_OPACITY) return { id: "ui.desktop.inactiveOpacity.follow-active" };
  if (typeof value === "boolean") return { id: value ? "ui.enabled" : "ui.disabled" };
  if (isWindowSize(value)) return dimensionsMessage(value);
  if (isStartupWindowState(value)) return { id: `ui.desktop.startupState.${value}` };
  if (isCloseBehavior(value)) return { id: `ui.desktop.closeBehavior.${value}` };
  if (isTitleBarStyle(value)) return { id: `ui.desktop.titleBar.${value}` };
  if (typeof value === "number") return {
    id: "ui.desktop.display.identifier",
    params: { identifier: value }
  };
  return { id: `ui.desktop.display.${value}` };
}

const PRESENCE_LOG_SUBJECTS = { "ui.show_taskbar": "ui.log.subject.taskbar", "ui.show_dock": "ui.log.subject.dock", "ui.keep_minimized_window": "ui.log.subject.minimized" } as const satisfies Record<string, DesktopLabelReference["id"]>;

export function desktopLogSubject(key: DesktopSettingId): DesktopLabelReference {
  return { id: `ui.log.subject.${key}` };
}

export function presenceLogSubject(label: keyof typeof PRESENCE_LOG_SUBJECTS): DesktopLabelReference {
  return { id: PRESENCE_LOG_SUBJECTS[label] };
}

export function desktopLogValue(value: DesktopValue, key?: DesktopSettingId): DesktopLogValueReference {
  if (value === "application" || (key === "confirmationStyle" && isConfirmationStyle(value))) return { id: `ui.log.value.confirmation.${value}` };
  if (isNavigationDestination(value)) return navigationDestinationMessage(value);
  if ((key === "opacity" || key === "inactiveOpacity") && typeof value === "number") return percentageMessage(value);
  if (typeof value === "boolean") return { id: value ? "ui.log.value.enabled" : "ui.log.value.disabled" };
  if (isWindowSize(value)) return dimensionsMessage(value);
  if (typeof value === "number") return {
    id: "ui.log.value.display",
    params: { identifier: value }
  };

  return { id: `ui.log.value.${value}` };
}
