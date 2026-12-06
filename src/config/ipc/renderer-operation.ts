/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { LogId, ParameterlessMessageId } from "../shared/messages/types";

export const RENDERER_OPERATION = Object.freeze({ outlineEnabled: "outline-enabled", outlineDisabled: "outline-disabled", gridEnabled: "grid-enabled", gridDisabled: "grid-disabled", restartCancelled: "restart-cancelled", trayCancelled: "tray-cancelled", themeCancelled: "theme-cancelled", visualsCancelled: "visuals-cancelled", splashSizeCancelled: "splash-size-cancelled", splashColorCancelled: "splash-color-cancelled", splashBackgroundCancelled: "splash-background-cancelled", splashImageCancelled: "splash-image-cancelled", backgroundCancelled: "background-cancelled" } as const);

export const RENDERER_OPERATIONS = Object.freeze({ [RENDERER_OPERATION.outlineEnabled]: "log.debug.outline.enabled", [RENDERER_OPERATION.outlineDisabled]: "log.debug.outline.disabled", [RENDERER_OPERATION.gridEnabled]: "log.debug.grid.enabled", [RENDERER_OPERATION.gridDisabled]: "log.debug.grid.disabled", [RENDERER_OPERATION.restartCancelled]: "log.app.restart.cancelled", [RENDERER_OPERATION.trayCancelled]: "log.desktop.tray.cancelled", [RENDERER_OPERATION.themeCancelled]: "log.appearance.custom.cancelled", [RENDERER_OPERATION.visualsCancelled]: "log.appearance.visual.cancelled", [RENDERER_OPERATION.splashSizeCancelled]: "log.splash.size.cancelled", [RENDERER_OPERATION.splashColorCancelled]: "log.splash.background.color.cancelled", [RENDERER_OPERATION.splashBackgroundCancelled]: "log.splash.background.cancelled", [RENDERER_OPERATION.splashImageCancelled]: "log.splash.image.cancelled", [RENDERER_OPERATION.backgroundCancelled]: "log.appearance.background.cancelled" } as const satisfies Record<string, Extract<LogId, ParameterlessMessageId>>);

export type RendererOperation = keyof typeof RENDERER_OPERATIONS;

export function isRendererOperation(value: unknown): value is RendererOperation {
  return typeof value === "string" && Object.hasOwn(RENDERER_OPERATIONS, value);
}
