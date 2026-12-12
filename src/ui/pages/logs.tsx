/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useLayoutEffect, useRef } from "react";
import { UI_TARGETS } from "../../config/ui/navigation/navigation";
import { SCROLL_TAIL_TOLERANCE } from "../../config/ui/logs";
import type { Snapshot } from "../../config/ipc/schemas/contract";
import type { Message } from "../../config/shared/messages/types";
import type { LogView } from "../client/logs/view";
import { LogEntry } from "../components/logs/entry";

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

  return (<section id={UI_TARGETS.logs} tabIndex={-1} className="tab-panel log-view" data-panel="logs" role="log" aria-live="polite" aria-relevant="additions text" ref={list} onScroll={(event) => {
    const element = event.currentTarget;
    follow.current = element.scrollHeight - element.clientHeight - element.scrollTop <= SCROLL_TAIL_TOLERANCE;
  }}>
    {visible.length === 0 && (<div className="log-empty" role="status">
      {text({ id: view.filtered ? "ui.empty.filtered" : "ui.empty.logs" })}
    </div>)}
    {visible.map((entry) => <LogEntry key={entry.id} entry={entry} language={language} text={text} />)}
  </section>);
});
