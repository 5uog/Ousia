/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RENDERER_OPERATION } from "../../../constants/ipc";
import type { RendererOperation } from "../schemas/renderer-operation";
import type { LogId, ParameterlessMessageId } from "../../shared/messages/types";

export const RENDERER_OPERATIONS = Object.freeze({ [RENDERER_OPERATION.outlineEnabled]: "log.debug.outline.enabled", [RENDERER_OPERATION.outlineDisabled]: "log.debug.outline.disabled", [RENDERER_OPERATION.gridEnabled]: "log.debug.grid.enabled", [RENDERER_OPERATION.gridDisabled]: "log.debug.grid.disabled", [RENDERER_OPERATION.trayCancelled]: "log.desktop.tray.cancelled", [RENDERER_OPERATION.themeCancelled]: "log.appearance.custom.cancelled", [RENDERER_OPERATION.visualsCancelled]: "log.appearance.visual.cancelled", [RENDERER_OPERATION.splashSizeCancelled]: "log.splash.size.cancelled", [RENDERER_OPERATION.splashImageCancelled]: "log.splash.image.cancelled", [RENDERER_OPERATION.backgroundCancelled]: "log.appearance.background.cancelled" } as const satisfies Record<RendererOperation, Extract<LogId, ParameterlessMessageId>>);
