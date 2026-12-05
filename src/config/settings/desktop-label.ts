/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DesktopValue } from "./desktop";
import { isWindowSize } from "./window-geometry";
import { isStartupWindowState, isCloseBehavior } from "./window-behavior";
import type { DesktopValueReference } from "../shared/messages/types";

export function desktopValueMessage(value: DesktopValue): DesktopValueReference {
  if (typeof value === "boolean") return { id: value ? "ui.enabled" : "ui.disabled" };
  if (isWindowSize(value)) return {
    id: "ui.desktop.dimensions",
    params: { width: value.width, height: value.height }
  };
  if (isStartupWindowState(value)) return { id: `ui.desktop.startupState.${value}` };
  if (isCloseBehavior(value)) return { id: `ui.desktop.closeBehavior.${value}` };
  if (typeof value === "number") return {
    id: "ui.desktop.display.identifier",
    params: { identifier: value }
  };
  return { id: `ui.desktop.display.${value}` };
}
