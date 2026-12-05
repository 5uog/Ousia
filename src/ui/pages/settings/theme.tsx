/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useLayoutEffect, useState } from "react";
import { isThemeSchedule, sameThemeSchedule } from "../../../config/settings/theme-schedule";
import { isThemeColor, THEME_COLOR_ROLES, themeColorTarget } from "../../../config/settings/theme-colors";
import type { ThemeColorRole } from "../../../config/settings/theme-colors";
import { sameCustomTheme } from "../../../config/settings/custom-theme";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { reportRendererOperation } from "../../client/transport";
import { THEMES, THEME_MODES } from "../../../config/settings/appearance";
import { UI_TARGETS } from "../../../config/ui/navigation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingTiming } from "../../components/setting-timing";
import { SettingsSection } from "../../components/settings-section";
import type { SettingsProps } from "../../client/settings-types";

type ThemeProps = Pick<SettingsProps, "appearance" | "resolvedTheme" | "previewTheme" | "themeDefaults" | "text" | "change" | "busy">;

export function ThemeSettings(props: ThemeProps) {
  return <ThemeFields key={`${props.appearance.theme}-${JSON.stringify(props.appearance.customTheme)}`} {...props} />;
}

function ThemeFields({ appearance, resolvedTheme, previewTheme, themeDefaults, text, change, busy }: ThemeProps) {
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

  function setColor(role: ThemeColorRole, color: string | undefined) {
    setDraft((current) => {
      const colors = { ...current.colors };
      if (color === undefined) delete colors[role];
      else if (isThemeColor(color)) colors[role] = color;
      return { ...current, colors };
    });
  }

  return (<>
    <SettingsSection category="theme" section="management" text={text}>
      <div className="settings-category-fields">
        <div className="field">
          <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.theme}>{text({ id: "ui.theme" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.theme.timing} text={text} /></span>
          <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
            const theme = THEME_MODES.find((value) => value === event.currentTarget.value);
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
        <label className="field">
          <span>{text({ id: "ui.theme.custom.base" })}</span>
          <select id={UI_TARGETS.customTheme} value={draft.base} disabled={busy} onChange={(event) => {
            const base = THEMES.find((theme) => theme === event.currentTarget.value);
            if (base) setDraft({ ...draft, base });
          }}>
            {THEMES.map((theme) => <option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>)}
          </select>
        </label>
      </div>
    </SettingsSection>
    <SettingsSection category="theme" section="colors" text={text}>
      <form className="settings-category-fields" onSubmit={(event) => {
        event.preventDefault();

        if (!busy && dirty) change({ ...appearance, customTheme: draft });
      }}>
        <p>{text({ id: "ui.theme.custom.colors.help" })}</p>
        {THEME_COLOR_ROLES.map((role) => {
          const value = draft.colors[role] ?? themeDefaults[draft.base][role];
          const target = themeColorTarget(role);
          return (<div className="field" key={role}>
            <label htmlFor={target}>{text({ id: `ui.theme.color.${role}` })}</label>
            <div className="field-action-row">
              {value !== undefined && <input id={target} type="color" value={value} disabled={busy} onChange={(event) => setColor(role, event.currentTarget.value)} />}
              <button className="quiet-button" type="button" disabled={busy || draft.colors[role] === undefined} onClick={() => setColor(role, undefined)}>{text({ id: "ui.theme.color.inherit" })}</button>
            </div>
          </div>);
        })}
        {dirty && <p role="status">{text({ id: "ui.theme.custom.preview" })}</p>}
        <div className="settings-actions">
          <button type="submit" className="quiet-button" disabled={busy || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
          <button type="button" className="quiet-button" disabled={busy || !dirty} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
        </div>
      </form>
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
