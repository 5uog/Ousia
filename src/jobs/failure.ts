/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ApplicationFailure } from "../config/shared/messages/failure";
import type { ErrorId } from "../config/shared/messages/types";

export function failureId(error: unknown): ErrorId {
  return error instanceof ApplicationFailure ? error.error.id : "error.request.failed";
}
