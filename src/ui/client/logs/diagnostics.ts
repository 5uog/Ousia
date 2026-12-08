/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_LOG_LEVEL, highestLevel } from "../../../config/event-stream/logging";
import type { DiagnosticPart } from "../../../config/event-stream/entry";
import type { Level } from "../../../config/event-stream/logging";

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
