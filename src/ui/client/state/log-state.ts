/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { DEFAULT_LOG_LEVEL, highestLevel, LEVELS } from "../../../config/event-stream/logging";
import type { DiagnosticPart } from "../../../config/event-stream/entry";
import type { Level } from "../../../config/event-stream/logging";
import type { Snapshot } from "../../../config/ipc/contract";
import type { Message } from "../../../config/shared/messages/types";

export function useLogView() {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<readonly Level[]>(LEVELS);
  const [clearedRevision, setClearedRevision] = useState(0);

  function toggle(level: Level, enabled: boolean) {
    setLevels((current) => (enabled ? [...new Set([...current, level])] : current.filter((item) => item !== level)));
  }

  function visible(snapshot: Snapshot, text: (message: Message) => string) {
    const normalized = query.trim().toLocaleLowerCase(snapshot.appearance.language);
    return snapshot.logs.filter((entry) => entry.revision > clearedRevision && levels.includes(entry.level) && [text(entry.message), text({ id: `ui.log.source.${entry.source}` }), entry.diagnostic ?? ""].join(" ").toLocaleLowerCase(snapshot.appearance.language).includes(normalized));
  }

  return { query, setQuery, levels, toggle, visible, clear: setClearedRevision, filtered: query.trim().length > 0 || levels.length !== LEVELS.length };
}

export type LogView = ReturnType<typeof useLogView>;

export function diagnosticLines(parts: readonly DiagnosticPart[]): DiagnosticPart[] {
  const lines: DiagnosticPart[] = [];
  let line = "";
  let level: Level = DEFAULT_LOG_LEVEL;

  for (const part of parts) {
    const fragments = part.text.split(/(?<=\n)/u);

    for (const fragment of fragments) {
      if (!fragment) continue;

      line += fragment;
      if (fragment !== "\n" && fragment !== "\r\n") level = highestLevel(level, part.level);

      if (fragment.endsWith("\n")) {
        lines.push({ text: line, level });
        line = "";
        level = DEFAULT_LOG_LEVEL;
      }
    }
  }

  if (line) lines.push({ text: line, level });

  return lines;
}
