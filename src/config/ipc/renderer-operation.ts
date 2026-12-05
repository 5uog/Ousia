/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { LogId, ParameterlessMessageId } from "../shared/messages/types";

export const RENDERER_OPERATIONS = Object.freeze({ "outline-enabled": "log.debug.outline.enabled", "outline-disabled": "log.debug.outline.disabled", "grid-enabled": "log.debug.grid.enabled", "grid-disabled": "log.debug.grid.disabled", "restart-cancelled": "log.app.restart.cancelled", "tray-cancelled": "log.desktop.tray.cancelled" } as const satisfies Record<string, Extract<LogId, ParameterlessMessageId>>);

export type RendererOperation = keyof typeof RENDERER_OPERATIONS;

export function isRendererOperation(value: unknown): value is RendererOperation {
  return typeof value === "string" && Object.hasOwn(RENDERER_OPERATIONS, value);
}
