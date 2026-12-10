/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { TooltipTarget } from "../overlays/contextual-help";
import { SearchField } from "../navigation/search-field";
import { UI_TARGETS } from "../../../config/ui/navigation/navigation";
import { LEVELS, LOG_LEVEL_LABELS } from "../../../config/event-stream/logging";
import { LOG_LEVEL_CLASS } from "../../../config/ui/logs";
import { iconUrl } from "../../../config/ui/assets";
import type { Message } from "../../../config/shared/messages/types";
import type { LogView } from "../../client/logs/view";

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
        <span>{text({ id: LOG_LEVEL_LABELS[level] })}</span>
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
