/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useState } from "react";
import { isThemeSchedule, sameThemeSchedule } from "../../../config/settings/theme-schedule";
import { sameCustomTheme } from "../../../config/settings/custom-theme";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { reportRendererOperation } from "../../client/transport";
import { THEMES, THEME_MODES } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

export function ThemeSettings({ appearance, resolvedTheme, previewTheme, text, change, busy }: Pick<SettingsProps, "appearance" | "resolvedTheme" | "previewTheme" | "text" | "change" | "busy">) {
  return (<>
    <SettingsSection category="theme" section="management" text={text}>
      <div className="settings-category-fields">
        <div className="field">
          <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.theme}>{text({ id: "ui.theme" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.theme.timing} text={text} /></span>
          <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
            const theme = THEME_MODES.find((value) => value === event.target.value);
            if (theme) change({ ...appearance, theme });
          }}>
            {THEME_MODES.map((theme) => (<option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>))}
          </select>
          <small>{text({
            id: "ui.theme.resolved",
            params: { value: text({ id: `ui.theme.${resolvedTheme}` }) }
          })}</small>
        </div>
        <ThemeScheduleFields key={`${appearance.themeSchedule.light}-${appearance.themeSchedule.dark}`} appearance={appearance} text={text} change={change} busy={busy} />
        {appearance.theme === "custom" && <CustomThemeFields key={JSON.stringify(appearance.customTheme)} appearance={appearance} previewTheme={previewTheme} text={text} change={change} busy={busy} />}
      </div>
    </SettingsSection>
  </>);
}

function ThemeScheduleFields({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const [schedule, setSchedule] = useState(appearance.themeSchedule);
  const valid = isThemeSchedule(schedule);
  const dirty = !sameThemeSchedule(schedule, appearance.themeSchedule);

  return (<form className="settings-category-fields" onSubmit={(event) => {
    event.preventDefault();

    if (!busy && valid && dirty) change({ ...appearance, themeSchedule: schedule });
  }}>
    <div className="settings-paired-fields">
      <label className="field"><span>{text({ id: "ui.theme.schedule.light" })}</span><input id={UI_TARGETS.themeSchedule} type="time" required value={schedule.light} disabled={busy} onChange={(event) => setSchedule({ ...schedule, light: event.currentTarget.value })} /></label>
      <label className="field"><span>{text({ id: "ui.theme.schedule.dark" })}</span><input type="time" required value={schedule.dark} disabled={busy} onChange={(event) => setSchedule({ ...schedule, dark: event.currentTarget.value })} /></label>
    </div>
    {!valid && <p role="status">{text({ id: "ui.theme.schedule.invalid" })}</p>}
    <div className="settings-actions">
      <button type="submit" className="quiet-button" disabled={busy || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
    </div>
  </form>);
}

function CustomThemeFields({ appearance, previewTheme, text, change, busy }: Pick<SettingsProps, "appearance" | "previewTheme" | "text" | "change" | "busy">) {
  const [draft, setDraft] = useState(appearance.customTheme);
  const dirty = !sameCustomTheme(draft, appearance.customTheme);

  useLayoutEffect(() => {
    previewTheme(dirty ? draft : null);
    return () => previewTheme(null);
  }, [draft, dirty, previewTheme]);

  function cancel() {
    setDraft(appearance.customTheme);
    reportRendererOperation(RENDERER_OPERATION.themeCancelled);
  }

  return (<form className="settings-category-fields" onSubmit={(event) => {
    event.preventDefault();

    if (!busy && dirty) change({ ...appearance, customTheme: draft });
  }}>
    <label className="field">
      <span>{text({ id: "ui.theme.custom.base" })}</span>
      <select id={UI_TARGETS.customTheme} value={draft.base} disabled={busy} onChange={(event) => {
        const base = THEMES.find((theme) => theme === event.currentTarget.value);
        if (base) setDraft({ ...draft, base });
      }}>
        {THEMES.map((theme) => <option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>)}
      </select>
    </label>
    {dirty && <p role="status">{text({ id: "ui.theme.custom.preview" })}</p>}
    <div className="settings-actions">
      <button type="submit" className="quiet-button" disabled={busy || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
      <button type="button" className="quiet-button" disabled={busy || !dirty} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
    </div>
  </form>);
}
