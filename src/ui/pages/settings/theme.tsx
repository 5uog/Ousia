/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEMES } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function ThemeSettings({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  return (<>
    <SettingsSection category="theme" section="management" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.theme}>{text({ id: "ui.theme" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.theme.timing} text={text} /></span>
        <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
          const theme = THEMES.find((value) => value === event.target.value);
          if (theme) change({ ...appearance, theme });
        }}>
          {THEMES.map((theme) => (<option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>))}
        </select>
      </div>
    </SettingsSection>
  </>);
}
