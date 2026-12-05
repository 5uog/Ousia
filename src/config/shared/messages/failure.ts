/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ErrorId, Message } from "./types";

export class ApplicationFailure extends Error {
  constructor(readonly error: Message<ErrorId>, readonly diagnostic?: string) {
    super(error.id);
  }
}

export function diagnosticOf(error: unknown): string {
  if (error instanceof ApplicationFailure && error.diagnostic) {
    return JSON.stringify({ id: error.error.id, detail: error.diagnostic, stack: error.stack });
  }

  return error instanceof Error ? (error.stack ?? error.message) : String(error);
}

export function failureDetailOf(error: unknown): string | undefined {
  return error instanceof ApplicationFailure ? error.diagnostic : diagnosticOf(error);
}
