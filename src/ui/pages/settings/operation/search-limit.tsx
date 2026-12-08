/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { SEARCH_KEYS } from "../../../../config/ui/navigation/search-interaction";
import { SEARCH_PREFERENCES, SEARCH_RESULT_LIMIT, SEARCH_FIELDS, isSearchLimit, searchPreferences } from "../../../../config/settings/operation/search";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "search" | "changeSearch" | "text" | "busy">;

export function SearchLimit({ search, changeSearch, text, busy }: Props) {
  const value = searchPreferences(search.value);
  const [invalidInput, setInvalidInput] = useState(false);
  const [draft, setDraft] = useState(value.limit === null ? "" : String(value.limit));
  const limit = draft.trim() === "" ? null : Number(draft);
  const valid = !invalidInput && isSearchLimit(limit);

  function apply() {
    if (!busy && valid && limit !== value.limit) void changeSearch({
      expectedRevision: search.preferencesRevision,
      value: { ...value, limit }
    });
  }

  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={SEARCH_FIELDS.limit.target}>{text({ id: SEARCH_FIELDS.limit.label })}</label><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.limit.help }} /></span>
    <div className="field-action-row">
      <input id={SEARCH_FIELDS.limit.target} type="number" min={SEARCH_RESULT_LIMIT.minimum} step={SEARCH_RESULT_LIMIT.step} value={draft} placeholder={text({ id: "ui.search.limit.unlimited" })} aria-invalid={!valid} disabled={busy} onChange={(event) => {
        setInvalidInput(event.currentTarget.validity.badInput);
        setDraft(event.currentTarget.value);
      }} onKeyDown={(event) => {
        if (event.key === SEARCH_KEYS.submit && !event.nativeEvent.isComposing) {
          event.preventDefault();
          apply();
        } else if (event.key === SEARCH_KEYS.dismiss && !event.nativeEvent.isComposing) {
          event.preventDefault();
          setDraft(value.limit === null ? "" : String(value.limit));
          setInvalidInput(false);
        }
      }} />
      <button type="button" className="quiet-button" disabled={busy || !valid || limit === value.limit} onClick={apply}>{text({ id: "ui.desktop.apply" })}</button>
    </div>
  </div>);
}
