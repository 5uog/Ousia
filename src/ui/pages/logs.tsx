/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TooltipTarget } from "../components/overlays/contextual-help";
import { memo, useLayoutEffect, useRef } from "react";
import { UI_TARGETS } from "../../config/ui/navigation/navigation";
import { LEVELS } from "../../config/event-stream/logging";
import { LOG_LEVEL_CLASS, SCROLL_TAIL_TOLERANCE } from "../../config/ui/logs";
import type { Snapshot } from "../../config/ipc/contract";
import type { Message } from "../../config/shared/messages/types";
import { iconUrl } from "../../config/ui/assets";
import { SearchField } from "../components/navigation/search-field";
import { diagnosticLines } from "../client/state/log-state";
import type { LogView } from "../client/state/log-state";

type ToolbarProps = {
  view: LogView;
  text: (message: Message) => string;
  clear: () => void;
  exportLogs: () => void;
};

export const LogToolbar = memo(function LogToolbar({ view, text, clear, exportLogs }: ToolbarProps) {
  return (<div className="log-toolbar">
    <div className="log-level-filters">
      {LEVELS.map((level) => (<label key={level} className={`log-filter ${LOG_LEVEL_CLASS[level]}`}>
        <input type="checkbox" checked={view.levels.includes(level)} onChange={(event) => view.toggle(level, event.target.checked)} />
        <span>{text({ id: `ui.level.${level}` })}</span>
      </label>))}
    </div>
    <SearchField id={UI_TARGETS.logs} label={text({ id: "ui.search" })} value={view.query} onChange={view.setQuery} compact />
    <div className="log-actions">
      <TooltipTarget description={text({ id: "ui.log.export" })}><button className="log-icon-action" type="button" aria-label={text({ id: "ui.log.export" })} onClick={exportLogs}>
        <img src={iconUrl("export")} alt="" aria-hidden="true" />
      </button></TooltipTarget>
      <TooltipTarget description={text({ id: "ui.log.clear" })}><button className="log-icon-action" type="button" aria-label={text({ id: "ui.log.clear" })} onClick={clear}>
        <img src={iconUrl("clear")} alt="" aria-hidden="true" />
      </button></TooltipTarget>
    </div>
  </div>);
});

type LogsProps = {
  logs: Snapshot["logs"];
  logRevision: Snapshot["logRevision"];
  language: Snapshot["appearance"]["language"];
  view: LogView;
  text: (message: Message) => string
};

export const Logs = memo(function Logs({ logs, logRevision, language, view, text }: LogsProps) {
  const list = useRef<HTMLElement>(null);
  const follow = useRef(true);
  const visible = view.visible(logs, language, text);

  useLayoutEffect(() => {
    const element = list.current;
    if (follow.current && element) element.scrollTop = element.scrollHeight;
  }, [logRevision, language, view.query, view.levels]);

  return (<section id="logs" className="tab-panel log-view" data-panel="logs" role="log" aria-live="polite" aria-relevant="additions text" ref={list} onScroll={(event) => {
    const element = event.currentTarget;
    follow.current = element.scrollHeight - element.clientHeight - element.scrollTop <= SCROLL_TAIL_TOLERANCE;
  }}>
    {visible.length === 0 && (<div className="log-empty" role="status">
      {text({ id: view.filtered ? "ui.empty.filtered" : "ui.empty.logs" })}
    </div>)}
    {visible.map((entry) => (<div key={entry.id} className={`log-entry log-${LOG_LEVEL_CLASS[entry.level]}`}>
      <time className="log-time" dateTime={new Date(entry.timestamp).toISOString()}>
        {new Date(entry.timestamp).toLocaleTimeString(language, { hour12: false })}
      </time>
      <span className="log-level">{text({ id: `ui.level.${entry.level}` })}</span>
      <span className="log-repeat">{entry.count > 1 ? `×${entry.count}` : ""}</span>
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
    </div>))}
  </section>);
});
