/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LOG_SOURCE_LABELS } from "../../../config/event-stream/entry";

import { useCallback, useMemo, useState } from "react";
import { LEVELS } from "../../../config/event-stream/logging";
import type { Level } from "../../../config/event-stream/logging";
import type { Snapshot } from "../../../config/ipc/schemas/contract";
import type { Message } from "../../../config/shared/messages/types";

export function useLogView() {
  const [query, setQuery] = useState("");
  const [levels, setLevels] = useState<readonly Level[]>(LEVELS);
  const [clearedRevision, setClearedRevision] = useState(0);

  const toggle = useCallback((level: Level, enabled: boolean) => {
    setLevels((current) => (enabled ? [...new Set([...current, level])] : current.filter((item) => item !== level)));
  }, []);

  const visible = useCallback((logs: Snapshot["logs"], language: Snapshot["appearance"]["language"], text: (message: Message) => string) => {
    const normalized = query.trim().toLocaleLowerCase(language);
    return logs.filter((entry) => entry.revision > clearedRevision && levels.includes(entry.level) && [text(entry.message), text({ id: LOG_SOURCE_LABELS[entry.source] }), entry.diagnostic ?? ""].join(" ").toLocaleLowerCase(language).includes(normalized));
  }, [query, clearedRevision, levels]);

  return useMemo(() => ({ query, setQuery, levels, toggle, visible, clear: setClearedRevision, filtered: query.trim().length > 0 || levels.length !== LEVELS.length }), [query, levels, toggle, visible]);
}

export type LogView = ReturnType<typeof useLogView>;
