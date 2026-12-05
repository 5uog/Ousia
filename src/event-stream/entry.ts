/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { randomUUID } from "node:crypto";
import type { DiagnosticPart, LogDiagnostic, LogEntry, LogSource } from "../config/event-stream/entry";
import { DIAGNOSTIC_LIMIT, highestLevel } from "../config/event-stream/logging";
import type { Level } from "../config/event-stream/logging";
import type { ErrorId, LogId, Message } from "../config/shared/messages/types";

function parameterIdentity(message: Message<LogId | ErrorId>): string {
  return JSON.stringify(message.params ?? {}, (_key, value: unknown) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return value;

    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
  });
}

function matchesEntry(entry: LogEntry, message: Message<LogId | ErrorId>, level: Level, source: LogSource, diagnostic: LogDiagnostic | undefined): boolean {
  const hasDetail = diagnostic !== undefined;
  return (entry.message.id === message.id && entry.source === source && (entry.diagnostic !== undefined) === hasDetail && (hasDetail || entry.level === level) && parameterIdentity(entry.message) === parameterIdentity(message));
}

function diagnosticPart(previous: string | undefined, diagnostic: LogDiagnostic, level: Level): DiagnosticPart {
  if (typeof diagnostic !== "string") return { text: diagnostic.chunk, level };

  const separator = previous && !previous.endsWith("\n") && !diagnostic.startsWith("\n") ? "\n" : "";
  return { text: separator + diagnostic, level };
}

export function updateEntry(previous: LogEntry | undefined, message: Message<LogId | ErrorId>, level: Level, revision: number, diagnostic: LogDiagnostic | undefined, source: LogSource): LogEntry {
  const timestamp = Date.now();
  const matched = previous && matchesEntry(previous, message, level, source, diagnostic) ? previous : undefined;
  const part = diagnostic === undefined ? undefined : diagnosticPart(matched?.diagnostic, diagnostic, level);
  const parts = part ? [...(matched?.diagnosticParts ?? []), part] : [];
  let length = parts.reduce((total, item) => total + item.text.length, 0);

  while (length > DIAGNOSTIC_LIMIT && parts.length > 1) {
    const removed = parts.shift();
    if (removed) length -= removed.text.length;
  }

  const first = parts[0];
  if (length > DIAGNOSTIC_LIMIT && first) parts[0] = { ...first, text: first.text.slice(-DIAGNOSTIC_LIMIT) };

  return { id: matched?.id ?? randomUUID(), message, level: matched ? highestLevel(matched.level, level) : level, source, timestamp, revision, count: (matched?.count ?? 0) + 1, ...(part === undefined ? {} : { diagnostic: parts.map(({ text }) => text).join(""), diagnosticParts: parts }) };
}
