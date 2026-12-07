/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_LOG_LEVEL, LOG_LIMIT } from "../config/event-stream/logging";
import { DEFAULT_LOG_SOURCE } from "../config/event-stream/entry";
import type { Level } from "../config/event-stream/logging";
import type { LogDiagnostic, LogEntry, LogSource } from "../config/event-stream/entry";
import type { ErrorId, LogId, Message } from "../config/shared/messages/types";
import { updateEntry } from "./entry";

export function createEventStream() {
  let revision = 0;
  let tail: ReturnType<typeof updateEntry> | undefined;
  const entries: LogEntry[] = [];

  return {
    get revision() {
      return revision;
    },
    append(message: Message<LogId | ErrorId>, level: Level = DEFAULT_LOG_LEVEL, diagnostic?: LogDiagnostic, source: LogSource = DEFAULT_LOG_SOURCE) {
      revision += 1;
      const updated = updateEntry(tail, message, level, revision, diagnostic, source);
      const entry = updated.entry;

      if (entry.id === tail?.entry.id) entries[entries.length - 1] = entry;
      else entries.push(entry);
      tail = updated;

      if (entries.length > LOG_LIMIT) entries.splice(0, entries.length - LOG_LIMIT);

      return entry;
    },

    read: () => ({ logs: entries.slice(), logRevision: revision })
  };
}
