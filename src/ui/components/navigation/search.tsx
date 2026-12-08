/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SearchPreferences } from "../../../config/settings/operation/search";
import { useState } from "react";
import { PAGES, SEARCH_TARGETS, UI_TARGETS } from "../../../config/ui/navigation/navigation";
import type { NavigationIntent, SearchTarget } from "../../../config/ui/navigation/navigation";
import type { Message } from "../../../config/shared/messages/types";
import { SETTINGS_CATEGORIES } from "../../../config/ui/navigation/settings-categories";
import { SearchField } from "./search-field";

type Props = {
  preferences: SearchPreferences;
  product: string;
  text: (message: Message) => string;
  navigate: (page: NavigationIntent, target?: string) => void;
};

export function GlobalSearch({ product, text, navigate, preferences }: Props) {
  const [query, setQuery] = useState("");
  const [focused, setFocused] = useState(false);

  const normalized = query.trim().toLocaleLowerCase();
  const results = normalized ? SEARCH_TARGETS.filter((target) => preferences.scopes.includes("scope" in target ? target.scope : "category" in target ? "settings" : "pages") && text({ id: target.label }).toLocaleLowerCase().includes(normalized)) : [];
  const open = focused && normalized.length > 0;

  function select(target: SearchTarget) {
    setQuery("");
    setFocused(false);
    navigate("category" in target ? { page: "settings", category: target.category } : target.page, target.target);
  }

  return (<div className={`global-search${open ? " is-open" : ""}`} onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false);
  }} onFocus={() => setFocused(true)}>
    <SearchField id={UI_TARGETS.globalSearch} label={text({
      id: "ui.global.search",
      params: { product }
    })} controls={UI_TARGETS.globalResults} value={query} onChange={(value) => {
      setQuery(value);
      setFocused(true);
    }} onKeyDown={(event) => {
      if (event.nativeEvent.isComposing) return;

      if (event.key === "Escape") setFocused(false);
      if (event.key === "Enter" && open && results[0]) select(results[0]);
    }} />
    <div id={UI_TARGETS.globalResults} className="global-search-results" aria-label={text({ id: "ui.search.results" })} aria-hidden={!open}>
      {results.length === 0 ? (<div className="global-search-status">{text({ id: "ui.search.none" })}</div>) : (<div className="global-search-list">
        {results.map((target) => (<button className="search-result-button" type="button" key={target.target} tabIndex={open ? 0 : -1} onClick={() => select(target)}>
          <span className="search-result-label">{text({ id: target.label })}</span>
          <span className="search-result-path">
            <span>{text({ id: PAGES.find((page) => page.id === target.page)?.label ?? "ui.workspace" })}</span>
            {"category" in target && SETTINGS_CATEGORIES.filter(({ id }) => id === target.category).map(({ id, label }) => (<span key={id}>{text({ id: label })}</span>))}
          </span>
        </button>))}
      </div>)}
    </div>
  </div>);
}
