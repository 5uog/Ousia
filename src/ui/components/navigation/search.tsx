/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { desktop, reportClientFailure } from "../../client/state/transport";
import { displayedSuggestions } from "../../client/navigation/search-limit";
import { matchingCandidates, normalizeSearch } from "../../client/navigation/search-matching";
import type { KeyboardEvent } from "react";
import { SEARCH_INTERACTION, SEARCH_KEYS } from "../../../config/ui/navigation/search-interaction";
import { useSearchHistoryJobs } from "../../client/navigation/search-history";
import { searchCandidates } from "../../client/navigation/search-candidates";
import type { SearchCandidate } from "../../client/navigation/search-candidates";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { SearchSnapshot, SearchHistoryChange } from "../../../config/settings/operation/search";
import { useEffect, useRef, useState } from "react";
import { PAGES, UI_TARGETS } from "../../../config/ui/navigation/navigation";
import type { NavigationIntent } from "../../../config/ui/navigation/navigation";
import type { Message } from "../../../config/shared/messages/types";
import { SETTINGS_CATEGORIES } from "../../../config/ui/navigation/settings-categories";
import { SearchField } from "./search-field";

type Props = {
  search: SearchSnapshot;
  changeSearchHistory: (change: SearchHistoryChange) => Promise<boolean>;
  language: Language;
  jobRevision: number;
  product: string;
  text: (message: Message) => string;
  navigate: (page: NavigationIntent, target?: string) => void;
};

export function GlobalSearch({ product, text, navigate, search, changeSearchHistory, language, jobRevision }: Props) {
  const list = useRef<HTMLDivElement>(null);
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const preferences = search.value;
  const jobs = useSearchHistoryJobs(preferences.scopes.includes("history"), jobRevision);
  const normalized = normalizeSearch(query);
  const matches = normalized ? matchingCandidates(searchCandidates(jobs, language, text), query, preferences) : [];
  const results = displayedSuggestions(matches, preferences.limit);
  const showingHistory = !normalized && preferences.saveHistory && preferences.history.length > 0;
  const open = focused && (normalized.length > 0 || showingHistory);

  useEffect(() => {
    if (search.effectiveRevision === search.preferencesRevision) return;

    void desktop.observeSearch(search.preferencesRevision).catch(reportClientFailure);
  }, [search.preferencesRevision, search.effectiveRevision]);

  function remember() {
    if (preferences.saveHistory && normalized) void changeSearchHistory({ expectedRevision: search.historyEpoch, query: query.trim() });
  }

  function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
    if (!open || event.nativeEvent.isComposing || (event.key !== SEARCH_KEYS.next && event.key !== SEARCH_KEYS.previous)) return;

    const buttons = Array.from(list.current?.querySelectorAll<HTMLButtonElement>(SEARCH_INTERACTION.resultButtonSelector) ?? []);
    if (!buttons.length) return;

    const current = buttons.findIndex((button) => button === document.activeElement);
    const next = event.key === SEARCH_KEYS.next ? Math.min(current + 1, buttons.length - 1) : current <= 0 ? -1 : current - 1;
    event.preventDefault();
    if (next < 0) document.getElementById(UI_TARGETS.globalSearch)?.focus();
    else buttons[next]?.focus();
  }

  function select(target: SearchCandidate) {
    remember();
    setQuery("");
    setFocused(false);
    navigate(target.category !== undefined ? { page: "settings", category: target.category } : target.page, target.target);
  }

  return (<div className={`global-search${open ? " is-open" : ""}`} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }} onFocus={() => setFocused(true)} onKeyDown={(event) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === SEARCH_KEYS.dismiss) {
      document.getElementById(UI_TARGETS.globalSearch)?.focus();
      setFocused(false);
    } else moveFocus(event);
  }}>
    <SearchField id={UI_TARGETS.globalSearch} label={text({
      id: "ui.global.search",
      params: { product }
    })} controls={UI_TARGETS.globalResults} value={query} onChange={(value) => {
      setQuery(value);
      setFocused(true);
    }} onKeyDown={(event) => {
      if (event.nativeEvent.isComposing) return;

      if (event.key === SEARCH_KEYS.submit && open && normalized) {
        event.preventDefault();
        if (results[0]) select(results[0]);
        else remember();
      }
    }} />
    <div ref={list} id={UI_TARGETS.globalResults} className="global-search-results" aria-label={text({ id: "ui.search.results" })} aria-hidden={!open}>
      {showingHistory ? (<div className="global-search-list">
        <div className="global-search-status">{text({ id: "ui.search.history.recent" })}</div>
        {displayedSuggestions(preferences.history, preferences.limit).map((entry) => (<button key={entry} type="button" className={SEARCH_INTERACTION.resultButtonClass} tabIndex={open ? 0 : -1} onClick={() => {
          document.getElementById(UI_TARGETS.globalSearch)?.focus();
          setQuery(entry);
        }}><span className="search-result-label">{entry}</span></button>))}
      </div>) : results.length === 0 ? (<div className="global-search-status">{text({ id: "ui.search.none" })}</div>) : (<div className="global-search-list">
        {results.map((target) => (<button className={SEARCH_INTERACTION.resultButtonClass} type="button" key={target.target} tabIndex={open ? 0 : -1} onClick={() => select(target)}>
          <span className="search-result-label">{target.label}</span>
          <span className="search-result-path">
            <span>{text({ id: PAGES.find((page) => page.id === target.page)?.label ?? "ui.workspace" })}</span>
            {target.scope === "history" && <span>{text({ id: "ui.jobs.history" })}</span>}
            {target.category !== undefined && SETTINGS_CATEGORIES.filter(({ id }) => id === target.category).map(({ id, label }) => (<span key={id}>{text({ id: label })}</span>))}
          </span>
        </button>))}
      </div>)}
    </div>
  </div>);
}
