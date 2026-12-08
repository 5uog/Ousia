/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { SEARCH_PREFERENCES, SEARCH_SCOPES, SEARCH_SCOPE_LABELS, SEARCH_FIELDS, SEARCH_MODES, SEARCH_MODE_LABELS, searchPreferences } from "../../../../config/settings/operation/search";
import type { SearchPreferences } from "../../../../config/settings/operation/search";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import { SearchLimit } from "./search-limit";

type Props = Pick<SettingsProps, "search" | "changeSearch" | "changeSearchHistory" | "text" | "busy">;
type FieldProps = Pick<Props, "text" | "busy"> & {
  value: SearchPreferences;
  change: (value: SearchPreferences) => void
};

function SearchScopeField({ value, change, text, busy }: FieldProps) {
  const label = SEARCH_FIELDS.scope.label;
  return (<div className="field" id={SEARCH_FIELDS.scope.target} tabIndex={-1} role="group" aria-label={text({ id: label })}>
    <span className="contextual-help-anchor"><span>{text({ id: label })}</span><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.scope.help }} /></span>
    <div className="settings-category-fields">
      {SEARCH_SCOPES.map((scope) => {
        const checked = value.scopes.includes(scope);
        return (<label key={scope} className="setting-checkbox">
          <input type="checkbox" checked={checked} disabled={busy} onChange={(event) => change({ ...value, scopes: event.currentTarget.checked ? [...value.scopes, scope] : value.scopes.filter((item) => item !== scope) })} />
          <span>{text({ id: SEARCH_SCOPE_LABELS[scope] })}</span>
        </label>);
      })}
    </div>
  </div>);
}

function SearchHistoryField({ value, change, search, changeSearchHistory, text, busy }: FieldProps & Pick<Props, "search" | "changeSearchHistory">) {
  const checked = value.saveHistory;
  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={SEARCH_FIELDS.history.target}>{text({ id: SEARCH_FIELDS.history.label })}</label><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.history.help }} /></span>
    <div className="settings-category-fields">
      <button id={SEARCH_FIELDS.history.target} type="button" role="switch" className="setting-switch" aria-checked={checked} aria-label={text({ id: SEARCH_FIELDS.history.label })} disabled={busy} onClick={() => change({ ...value, saveHistory: !checked })}>
        <span className="setting-switch-track" aria-hidden="true" />
        <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
      </button>
      <button className="quiet-button" type="button" disabled={busy || !search.value.history.length} onClick={() => void changeSearchHistory({ expectedRevision: search.historyEpoch, query: null })}>{text({ id: "ui.search.history.clear" })}</button>
    </div>
  </div>);
}

function SearchModeField({ value, change, text, busy }: FieldProps) {
  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={SEARCH_FIELDS.mode.target}>{text({ id: SEARCH_FIELDS.mode.label })}</label><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.mode.help }} /></span>
    <select id={SEARCH_FIELDS.mode.target} value={value.mode} disabled={busy} onChange={(event) => {
      const mode = SEARCH_MODES.find((candidate) => candidate === event.currentTarget.value);
      if (mode) change({ ...value, mode });
    }}>
      {SEARCH_MODES.map((mode) => (<option key={mode} value={mode}>{text({ id: SEARCH_MODE_LABELS[mode] })}</option>))}
    </select>
  </div>);
}

export const SearchSettings = memo(function SearchSettings({ search, changeSearch, changeSearchHistory, text, busy }: Props) {
  const value = searchPreferences(search.value);
  const change = (next: SearchPreferences) => void changeSearch({ expectedRevision: search.preferencesRevision, value: next });
  const fields = { value, change, text, busy };

  return (<SettingsSection {...SEARCH_PREFERENCES.location} text={text}>
    <div className="settings-category-fields">
      <div className="settings-paired-fields">
        <SearchScopeField {...fields} />
        <SearchHistoryField {...fields} {...{ search, changeSearchHistory }} />
      </div>
      <div className="settings-paired-fields settings-aligned-fields">
        <SearchLimit key={String(value.limit)} {...{ search, changeSearch, text, busy }} />
        <SearchModeField {...fields} />
      </div>
    </div>
  </SettingsSection>);
});
