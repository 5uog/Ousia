/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { LANGUAGES } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function GeneralSettings({ appearance, text, change, busy, restart }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy" | "restart">) {
  return (<>
    <SettingsSection category="general" section="language" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.language}>{text({ id: "ui.language" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.language.timing} text={text} /></span>
        <select id={UI_TARGETS.language} value={appearance.language} disabled={busy} onChange={(event) => {
          const language = LANGUAGES.find((value) => value === event.target.value);
          if (language) change({ ...appearance, language });
        }}>
          {LANGUAGES.map((language) => (<option key={language} value={language}>{text({ id: `ui.language.${language}` })}</option>))}
        </select>
      </div>
    </SettingsSection>
    <SettingsSection category="general" section="exit" text={text}>
      <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button>
    </SettingsSection>
  </>);
}
