/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SearchLimit } from "./search-limit";
import { SEARCH_PREFERENCES, SEARCH_SCOPES, SEARCH_SCOPE_LABELS, SEARCH_FIELDS, SEARCH_MODES, SEARCH_MODE_LABELS, searchPreferences } from "../../../../config/settings/operation/search";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "search" | "changeSearch" | "changeSearchHistory" | "text" | "busy">;

export function SearchSettings({ search, changeSearch, changeSearchHistory, text, busy }: Props) {
  const revision = search.preferencesRevision;
  const value = searchPreferences(search.value);

  return (<SettingsSection {...SEARCH_PREFERENCES.location} text={text}>
    <div className="field" id={SEARCH_FIELDS.scope.target} tabIndex={-1}>
      <span className="contextual-help-anchor"><span>{text({ id: SEARCH_FIELDS.scope.label })}</span><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.scope.help }} /></span>
      <div className="settings-paired-fields">
        {SEARCH_SCOPES.map((scope) => {
          const checked = value.scopes.includes(scope);
          return (<button key={scope} className="setting-switch" type="button" role="switch" aria-checked={checked} disabled={busy} onClick={() => void changeSearch({
            expectedRevision: revision,
            value: { ...value, scopes: checked ? value.scopes.filter((item) => item !== scope) : [...value.scopes, scope] }
          })}>
            <span className="setting-switch-track" aria-hidden="true" /><span>{text({ id: SEARCH_SCOPE_LABELS[scope] })}</span>
          </button>);
        })}
      </div>
    </div>
    <div className="field">
      <span className="contextual-help-anchor"><label htmlFor={SEARCH_FIELDS.history.target}>{text({ id: SEARCH_FIELDS.history.label })}</label><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.history.help }} /></span>
      <div className="settings-paired-fields">
        <button id={SEARCH_FIELDS.history.target} type="button" role="switch" className="setting-switch" aria-checked={value.saveHistory} disabled={busy} onClick={() => void changeSearch({
          expectedRevision: revision,
          value: { ...value, saveHistory: !value.saveHistory }
        })}>
          <span className="setting-switch-track" aria-hidden="true" /><span>{text({ id: value.saveHistory ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
        <button className="quiet-button" type="button" disabled={busy || !search.value.history.length} onClick={() => void changeSearchHistory({ expectedRevision: search.historyEpoch, query: null })}>{text({ id: "ui.search.history.clear" })}</button>
      </div>
    </div>
    <SearchLimit key={String(value.limit)} {...{ search, changeSearch, text, busy }} />
    <div className="field">
      <span className="contextual-help-anchor"><label htmlFor={SEARCH_FIELDS.mode.target}>{text({ id: SEARCH_FIELDS.mode.label })}</label><SettingTiming timing={SEARCH_PREFERENCES.timing} text={text} description={{ id: SEARCH_FIELDS.mode.help }} /></span>
      <select id={SEARCH_FIELDS.mode.target} value={value.mode} disabled={busy} onChange={(event) => {
        const mode = SEARCH_MODES.find((candidate) => candidate === event.currentTarget.value);
        if (mode) void changeSearch({
          expectedRevision: revision,
          value: { ...value, mode }
        });
      }}>
        {SEARCH_MODES.map((mode) => (<option key={mode} value={mode}>{text({ id: SEARCH_MODE_LABELS[mode] })}</option>))}
      </select>
    </div>
  </SettingsSection>);
}
