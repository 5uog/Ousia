/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo } from "react";
import { UI_TARGETS } from "../../../config/ui/navigation/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance/appearance-definition";
import { SettingTiming } from "../../components/settings/setting-timing";
import { DisplaySetting } from "../../components/settings/display-setting";
import { WindowSizeSetting } from "../../components/settings/window-size-setting";
import { CLOSE_BEHAVIORS, STARTUP_WINDOW_STATES, TITLE_BAR_STYLES } from "../../../config/settings/desktop/window-behavior";
import { WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY } from "../../../config/app/desktop/window";
import { DesktopSelect, DesktopSwitch } from "../../components/settings/desktop-setting";
import type { DesktopControlProps } from "../../components/settings/desktop-setting";
import { SettingsSection } from "../../components/settings/settings-section";
import type { SettingsProps } from "../../client/settings/settings-types";

export const WindowSettings = memo(function WindowSettings(props: Pick<SettingsProps, "appearance" | "change" | "displays"> & DesktopControlProps) {
  const { appearance, text, change, busy } = props;
  const { minimum, maximum } = WINDOW_OPACITY_PERCENT;
  const opacityChoices = Array.from({ length: maximum - minimum + 1 }, (_, index) => {
    const value = minimum + index;
    const label = text({
      id: "ui.desktop.opacity.percent",
      params: { percent: value }
    });
    return { value, label };
  });

  return (<>
    <SettingsSection category="window" section="display" text={text}>
      <div className="settings-paired-fields settings-aligned-fields settings-paired-fields--display">
        <div className="settings-unframed-column settings-unframed-column--five-rows">
          <DesktopSwitch {...props} setting="alwaysOnTop" />
          <DesktopSwitch {...props} setting="startupFocus" />
          <DesktopSelect {...props} setting="startupState" choices={STARTUP_WINDOW_STATES.map((value) => ({ value, label: text({ id: `ui.desktop.startupState.${value}` }) }))} />
          <DesktopSelect {...props} setting="opacity" choices={opacityChoices} />
          <DesktopSelect {...props} setting="inactiveOpacity" choices={[
            { value: FOLLOW_ACTIVE_OPACITY, label: text({ id: "ui.desktop.inactiveOpacity.follow-active" }) },
            ...opacityChoices
          ]} />
        </div>
        <div className="settings-framed-column settings-framed-column--two-rows">
          <div className="field">
            <span className="contextual-help-anchor"><span id={UI_TARGETS.showTaskbarLabel}>{text({ id: "ui.show_taskbar" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.showTaskbar.timing} text={text} /></span>
            <button id={UI_TARGETS.showTaskbar} className="setting-switch" type="button" role="switch" aria-checked={appearance.showTaskbar} aria-labelledby={UI_TARGETS.showTaskbarLabel} disabled={busy} onClick={() => change({ ...appearance, showTaskbar: !appearance.showTaskbar })}>
              <span className="setting-switch-track" aria-hidden="true" />
              <span>{text({ id: appearance.showTaskbar ? "ui.enabled" : "ui.disabled" })}</span>
            </button>
          </div>
          <DesktopSwitch {...props} setting="tray" />
        </div>
        <DesktopSelect {...props} setting="titleBar" choices={TITLE_BAR_STYLES.map((value) => ({ value, label: text({ id: `ui.desktop.titleBar.${value}` }) }))} />
      </div>
    </SettingsSection>
    <SettingsSection category="window" section="geometry" text={text}>
      <div className="settings-paired-fields settings-aligned-fields settings-paired-fields--geometry">
        <div className="settings-unframed-column settings-unframed-column--four-rows">
          <DesktopSwitch {...props} setting="rememberPosition" />
          <DesktopSwitch {...props} setting="rememberSize" />
          <DisplaySetting {...props} />
          <DesktopSwitch {...props} setting="sizeLocked" />
        </div>
        <WindowSizeSetting {...props} />
      </div>
    </SettingsSection>
    <SettingsSection category="window" section="close" text={text}>
      <DesktopSelect {...props} setting="closeBehavior" choices={CLOSE_BEHAVIORS.map((value) => ({ value, label: text({ id: `ui.desktop.closeBehavior.${value}` }) }))} />
    </SettingsSection>
  </>);
});
