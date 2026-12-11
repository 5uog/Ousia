/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LOG_SOURCE_LABELS } from "../../../config/event-stream/entry";

import { formatGroupedInteger } from "../../client/regional/decimal-format";
import { useContext } from "react";
import { RegionalContext } from "../../client/regional/context";
import { formatTimestamp } from "../../client/regional/datetime";
import { LOG_LEVEL_LABELS } from "../../../config/event-stream/logging";
import { LOG_LEVEL_CLASS, LOG_REPEAT_PREFIX } from "../../../config/ui/logs";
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
      {formatTimestamp(entry.timestamp, language, regional, true)}
    </time>
    <span className="log-level">{text({ id: LOG_LEVEL_LABELS[entry.level] })}</span>
    <span className="log-repeat">{entry.count > 1 ? `${LOG_REPEAT_PREFIX}${formatGroupedInteger(BigInt(entry.count), language, regional)}` : ""}</span>
    <span className="log-source">{text({ id: LOG_SOURCE_LABELS[entry.source] })}</span>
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
