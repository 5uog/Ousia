/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useContext, useLayoutEffect, useState } from "react";
import { SEARCH_SCOPES, DEFAULT_SEARCH_PREFERENCES } from "../../../config/settings/operation/search";
import { SEARCH_KEYS } from "../../../config/ui/navigation/search-interaction";
import { LOG_PAGE, UI_TARGETS } from "../../../config/ui/navigation/navigation";
import type { NavigationIntent, Page } from "../../../config/ui/navigation/navigation";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { Message } from "../../../config/shared/messages/types";
import type { LogView } from "../../client/logs/view";
import { RegionalContext } from "../../client/regional/context";
import { searchCandidates } from "../../client/navigation/search/candidates";
import type { SearchCandidate } from "../../client/navigation/search/candidates";
import { matchingCandidates, normalizeSearch } from "../../client/navigation/search/matching";
import { useSearchHistoryJobs } from "../../client/navigation/search/history";
import { SearchField } from "./search-field";

const preferences = { ...DEFAULT_SEARCH_PREFERENCES, scopes: SEARCH_SCOPES };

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
  const matches = logs || !normalizeSearch(query) ? [] : matchingCandidates(searchCandidates(jobs, language, text, regional).filter((candidate) => candidate.page === page), query, preferences);

  useLayoutEffect(() => {
    document.getElementById(UI_TARGETS.pageSearch)?.focus();
  }, []);

  function select(candidate: SearchCandidate) {
    navigate(candidate.category === undefined ? candidate.page : { page: "settings", category: candidate.category }, candidate.target);
  }

  return (<div className="page-search" role="search" aria-label={text({ id: "ui.search.page" })}>
    <div className="page-search-controls">
      <SearchField id={UI_TARGETS.pageSearch} label={text({ id: logs ? "ui.search" : "ui.search.page" })} value={logs ? view.query : query} onChange={logs ? view.setQuery : setQuery} onKeyDown={(event) => {
        if (event.nativeEvent.isComposing || event.key !== SEARCH_KEYS.submit || !matches[0]) return;

        event.preventDefault();
        select(matches[0]);
      }} />
      <button type="button" className="quiet-button" onClick={close}>{text({ id: "ui.search.close" })}</button>
    </div>
    {!logs && normalizeSearch(query) && <div className="page-search-results" aria-label={text({ id: "ui.search.results" })}>
      {matches.length === 0 ? <p className="global-search-status">{text({ id: "ui.search.none" })}</p> : matches.map((candidate) => (<button key={candidate.target} className="search-result-button" type="button" onClick={() => select(candidate)}><span className="search-result-label">{candidate.label}</span></button>))}
    </div>}
  </div>);
}
