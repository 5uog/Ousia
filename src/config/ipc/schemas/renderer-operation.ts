/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RENDERER_OPERATION } from "../../../constants/ipc";

export type RendererOperation = typeof RENDERER_OPERATION[keyof typeof RENDERER_OPERATION];

export function isRendererOperation(value: unknown): value is RendererOperation {
  return typeof value === "string" && Object.values(RENDERER_OPERATION).some((operation) => operation === value);
}
