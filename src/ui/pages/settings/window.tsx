/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function WindowSettings({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  return (<>
    <SettingsSection category="window" section="display" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><span id={UI_TARGETS.showTaskbarLabel}>{text({ id: "ui.show_taskbar" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.showTaskbar.timing} text={text} /></span>
        <button id={UI_TARGETS.showTaskbar} className="setting-switch" type="button" role="switch" aria-checked={appearance.showTaskbar} aria-labelledby={UI_TARGETS.showTaskbarLabel} disabled={busy} onClick={() => change({ ...appearance, showTaskbar: !appearance.showTaskbar })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: appearance.showTaskbar ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
    </SettingsSection>
  </>);
}
