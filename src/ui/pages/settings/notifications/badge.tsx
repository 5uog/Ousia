/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { LEVELS, LOG_LEVEL_LABELS } from "../../../../config/event-stream/logging";
import { BADGE_FIELDS, BADGE_LOCATION, BADGE_PREFERENCES } from "../../../../config/settings/notifications/badge";
import type { BadgePreferences } from "../../../../config/settings/notifications/badge";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "badge" | "changeBadge" | "text" | "busy">;

export const BadgeSettings = memo(function BadgeSettings({ badge, changeBadge, text, busy }: Props) {
  const { value, revision } = badge;
  const change = (next: BadgePreferences) => void changeBadge({ expectedRevision: revision, value: next });
  const { visible, levels } = BADGE_FIELDS;

  return (<SettingsSection {...BADGE_LOCATION} text={text}>
    <div className="settings-paired-fields settings-aligned-fields">
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={visible.target}>{text({ id: visible.label })}</label><SettingTiming timing={BADGE_PREFERENCES.timing} text={text} description={{ id: visible.help }} /></span>
        <button id={visible.target} type="button" role="switch" className="setting-switch" aria-checked={value.visible} aria-label={text({ id: visible.label })} disabled={busy} onClick={() => change({ ...value, visible: !value.visible })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: value.visible ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <div className="field" id={levels.target} tabIndex={-1} role="group" aria-label={text({ id: levels.label })}>
        <span className="contextual-help-anchor"><span>{text({ id: levels.label })}</span><SettingTiming timing={BADGE_PREFERENCES.timing} text={text} description={{ id: levels.help }} /></span>
        <div className="settings-category-fields">
          {LEVELS.map((level) => (<label key={level} className="setting-checkbox">
            <input type="checkbox" checked={value.levels.includes(level)} disabled={busy} onChange={(event) => change({ ...value, levels: event.currentTarget.checked ? [...value.levels, level] : value.levels.filter((item) => item !== level) })} />
            <span>{text({ id: LOG_LEVEL_LABELS[level] })}</span>
          </label>))}
        </div>
      </div>
    </div>
  </SettingsSection>);
});
