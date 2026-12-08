/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { LANGUAGES } from "../../../config/settings/appearance/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance/appearance-definition";
import { SettingTiming } from "../../components/settings/setting-timing";
import { NAVIGATION_DESTINATIONS } from "../../../config/ui/navigation/navigation-pages";
import { navigationDestinationMessage } from "../../../config/settings/desktop/desktop-label";
import { DesktopSwitch, DesktopSelect } from "../../components/settings/desktop-setting";
import type { DesktopControlProps } from "../../components/settings/desktop-setting";
import { SettingsSection } from "../../components/settings/settings-section";
import type { SettingsProps } from "../../client/settings/settings-types";

export const GeneralSettings = memo(function GeneralSettings(props: Pick<SettingsProps, "appearance" | "change" | "restart"> & DesktopControlProps) {
  const { appearance, text, change, busy, restart } = props;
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
    <SettingsSection category="general" section="startup" text={text}>
      <div className="settings-paired-fields">
        <DesktopSwitch {...props} setting="login" />
        <DesktopSwitch {...props} setting="background" />
        <DesktopSelect {...props} setting="startupPage" choices={NAVIGATION_DESTINATIONS.map(({ id }) => ({ value: id, label: text(navigationDestinationMessage(id)) }))} />
        <DesktopSwitch {...props} setting="restorePage" />
      </div>
    </SettingsSection>
    <SettingsSection category="general" section="exit" text={text}>
      <div className="settings-paired-fields settings-paired-fields--exit">
        <DesktopSwitch {...props} setting="confirmQuit" />
        <button id={UI_TARGETS.restart} className="quiet-button" type="button" disabled={busy} onClick={restart}>{text({ id: "ui.restart" })}</button>
      </div>
    </SettingsSection>
  </>);
});
