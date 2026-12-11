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

export function safeDiagnostic(detail: string): string {
  return detail.split("\n").filter((line) => !/(?:authorization|bearer|password|passwd|secret|credential|api[-_ ]?key|access[-_ ]?token|refresh[-_ ]?token|cookie|private[-_ ]?key)/iu.test(line)).map((line) => line.replace(/(?:https?|file):\/\/[^\s)]+/giu, (url) => {
    try {
      const parsed = new URL(url);
      parsed.username = "";
      parsed.password = "";
      parsed.search = "";
      parsed.hash = "";
      return parsed.href;
    } catch {
      return "";
    }
  })).join("\n");
}
