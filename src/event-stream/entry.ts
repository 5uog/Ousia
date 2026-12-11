/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHA256_DIGEST } from "../config/shared/identity";

import { createHash, randomUUID } from "node:crypto";
import type { DiagnosticPart, LogDiagnostic, LogEntry, LogSource } from "../config/event-stream/entry";
import { DIAGNOSTIC_LIMIT, highestLevel } from "../config/event-stream/logging";
import type { Level } from "../config/event-stream/logging";
import type { ErrorId, LogId, Message } from "../config/shared/messages/types";

type DiagnosticRecord = DiagnosticPart & Readonly<{
  identity?: string
}>;

type StreamEntry = Readonly<{
  entry: LogEntry;
  records: readonly DiagnosticRecord[]
}>;

function parameterIdentity(message: Message<LogId | ErrorId>): string {
  return JSON.stringify(message.params ?? {}, (_key, value: unknown) => {
    if (typeof value !== "object" || value === null || Array.isArray(value)) return value;

    return Object.fromEntries(Object.entries(value).sort(([left], [right]) => left.localeCompare(right)));
  });
}

function matchesEntry(entry: LogEntry, message: Message<LogId | ErrorId>, level: Level, source: LogSource, diagnostic: LogDiagnostic | undefined): boolean {
  const hasDetail = diagnostic !== undefined;
  return entry.message.id === message.id && entry.source === source && (entry.diagnostic !== undefined) === hasDetail && (hasDetail || entry.level === level) && parameterIdentity(entry.message) === parameterIdentity(message);
}

function retainDiagnostics(previous: StreamEntry | undefined, diagnostic: LogDiagnostic, level: Level): DiagnosticRecord[] {
  const records = [...(previous?.records ?? [])];

  if (typeof diagnostic === "string") {
    const identity = createHash(SHA256_DIGEST.algorithm).update(diagnostic).digest(SHA256_DIGEST.encoding);
    const index = records.findIndex((record) => record.identity === identity);
    const existing = records[index];

    if (existing) {
      records[index] = { ...existing, level: highestLevel(existing.level, level) };
      return records;
    }

    const detail = previous?.entry.diagnostic;
    const separator = detail && !detail.endsWith("\n") && !diagnostic.startsWith("\n") ? "\n" : "";
    records.push({ text: separator + diagnostic, level, identity });
  } else records.push({ text: diagnostic.chunk, level });

  let length = records.reduce((total, record) => total + record.text.length, 0);

  while (length > DIAGNOSTIC_LIMIT && records.length > 1) {
    const removed = records.shift();
    if (removed) length -= removed.text.length;
  }

  const first = records[0];
  if (length > DIAGNOSTIC_LIMIT && first) records[0] = { ...first, text: first.text.slice(-DIAGNOSTIC_LIMIT) };

  return records;
}

export function updateEntry(previous: StreamEntry | undefined, message: Message<LogId | ErrorId>, level: Level, revision: number, diagnostic: LogDiagnostic | undefined, source: LogSource): StreamEntry {
  const timestamp = Date.now();
  const matched = previous && matchesEntry(previous.entry, message, level, source, diagnostic) ? previous : undefined;
  const records = diagnostic === undefined ? [] : retainDiagnostics(matched, diagnostic, level);
  const diagnosticParts = records.map(({ text, level }) => ({ text, level }));
  const entry = matched?.entry;

  return {
    records,
    entry: { id: entry?.id ?? randomUUID(), message, level: entry ? highestLevel(entry.level, level) : level, source, timestamp, revision, count: (entry?.count ?? 0) + 1, ...(diagnostic === undefined ? {} : { diagnostic: diagnosticParts.map(({ text }) => text).join(""), diagnosticParts }) }
  };
}
