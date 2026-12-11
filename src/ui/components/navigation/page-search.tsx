/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext, useLayoutEffect, useState } from "react";
import { PAGE_FIND_SHORTCUT } from "../../../config/settings/operation/shortcut-keys";
import { SEARCH_INTERACTION, SEARCH_KEYS } from "../../../config/ui/navigation/search-interaction";
import { LOG_PAGE, UI_TARGETS } from "../../../config/ui/navigation/navigation";
import type { NavigationIntent, Page } from "../../../config/ui/navigation/navigation";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import type { LogView } from "../../client/logs/view";
import { RegionalContext } from "../../client/regional/context";
import { searchCandidates } from "../../client/navigation/search/candidates";
import type { SearchCandidate } from "../../client/navigation/search/candidates";
import { matchingPageCandidates, normalizeSearch } from "../../client/navigation/search/matching";
import { useSearchHistoryJobs } from "../../client/navigation/search/history";
import { SearchField } from "./search-field";
import { iconUrl } from "../../../config/ui/assets";
import { TooltipTarget } from "../overlays/contextual-help";

export function PageSearchTrigger({ open, text, activate }: {
  open: boolean;
  text: (message: Message) => string;
  activate: () => void
}) {
  const label = text({ id: "ui.search.page" });

  return (<div className="page-search-trigger-slot">
    <TooltipTarget description={label}><button id={UI_TARGETS.pageSearchTrigger} type="button" className="page-search-trigger" aria-label={label} aria-keyshortcuts={PAGE_FIND_SHORTCUT} aria-expanded={open} onClick={activate}>{text({ id: "ui.search.page.shortcut" })}</button></TooltipTarget>
  </div>);
}

export function PageSearch({ page, language, jobRevision, view, text, navigate, close }: {
  page: Page;
  language: Language;
  jobRevision: number;
  view: LogView;
  text: (message: Message) => string;
  navigate: (intent: NavigationIntent, target?: string) => void;
  close: () => void
}) {
  const regional = useContext(RegionalContext);
  const [query, setQuery] = useState("");
  const jobs = useSearchHistoryJobs(page === "jobs", jobRevision);
  const logs = page === LOG_PAGE;
  const matches = logs || !normalizeSearch(query) ? [] : matchingPageCandidates(searchCandidates(jobs, language, text, regional), page, query);

  useLayoutEffect(() => {
    document.getElementById(UI_TARGETS.pageSearch)?.focus();
  }, []);

  function select(candidate: SearchCandidate) {
    navigate(candidate.category === undefined ? candidate.page : { page: "settings", category: candidate.category }, candidate.target);
  }

  return (<div className="page-search" role="search" aria-label={text({ id: "ui.search.page" })} onKeyDown={(event) => {
    if (event.nativeEvent.isComposing || event.key !== SEARCH_KEYS.dismiss) return;

    event.preventDefault();
    event.stopPropagation();
    close();
  }}>
    <div className="page-search-controls">
      <SearchField id={UI_TARGETS.pageSearch} label={text({ id: logs ? "ui.search" : "ui.search.page" })} value={logs ? view.query : query} onChange={logs ? view.setQuery : setQuery} onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.key !== SEARCH_KEYS.submit || !matches[0]) return;

        event.preventDefault();
        select(matches[0]);
      }} />
      <TooltipTarget description={text({ id: "ui.search.close" })}><button type="button" className="icon-action" aria-label={text({ id: "ui.search.close" })} onClick={close}>
        <img src={iconUrl("close")} alt="" aria-hidden="true" />
      </button></TooltipTarget>
    </div>
    {!logs && normalizeSearch(query) && <div className="page-search-results" aria-label={text({ id: "ui.search.results" })}>
      {matches.length === 0 ? <p className="global-search-status">{text({ id: "ui.search.none" })}</p> : matches.map((candidate) => (<button key={candidate.target} className={SEARCH_INTERACTION.resultButtonClass} type="button" onClick={() => select(candidate)}><span className="search-result-label">{candidate.label}</span></button>))}
    </div>}
  </div>);
}
