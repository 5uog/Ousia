/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { formatHistoryTimestamp } from "../../client/calculation/history-timestamp";
import { LOG_LEVEL_CLASS, LOG_REPEAT_PREFIX, LOG_TIME_OPTIONS } from "../../../config/ui/logs";
import type { LogEntry as Entry } from "../../../config/event-stream/entry";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import { diagnosticLines } from "../../client/logs/diagnostics";

type Props = {
  entry: Entry;
  language: Language;
  text: (message: Message) => string
};

export function LogEntry({ entry, language, text }: Props) {
  const regional = useContext(RegionalContext);

  return (<div className={`log-entry log-${LOG_LEVEL_CLASS[entry.level]}`}>
    <time className="log-time" dateTime={new Date(entry.timestamp).toISOString()}>
      {regional.dateFormat === "locale" ? new Date(entry.timestamp).toLocaleTimeString(language, LOG_TIME_OPTIONS) : formatHistoryTimestamp(new Date(entry.timestamp).toISOString(), language, regional)}
    </time>
    <span className="log-level">{text({ id: `ui.level.${entry.level}` })}</span>
    <span className="log-repeat">{entry.count > 1 ? `${LOG_REPEAT_PREFIX}${entry.count}` : ""}</span>
    <span className="log-source">{text({ id: `ui.log.source.${entry.source}` })}</span>
    <div className="log-message">
      {entry.diagnostic && entry.diagnosticParts ? (<details className="diagnostic">
        <summary>{text(entry.message)}</summary>
        <pre>
          {diagnosticLines(entry.diagnosticParts).map((line, index) => (<span key={index} className={`diagnostic-${line.level}`}>
            {line.text}
          </span>))}
        </pre>
      </details>) : (text(entry.message))}
    </div>
  </div>);
}
