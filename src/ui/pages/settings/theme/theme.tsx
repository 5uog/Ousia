/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { ThemePresetSettings } from "./theme-presets";
import { ThemeBackgroundSettings } from "./theme-background";
import { ThemeVisualSettings } from "./theme-visuals";
import { memo, useLayoutEffect, useState } from "react";
import { isThemeSchedule, sameThemeSchedule } from "../../../../config/settings/theme/theme-schedule";
import { isThemeColor, THEME_COLOR_ROLES, THEME_CONTRAST, themeColorTarget, themeContrast } from "../../../../config/settings/theme/theme-colors";
import type { ThemeColorRole } from "../../../../config/settings/theme/theme-colors";
import { sameCustomTheme } from "../../../../config/settings/theme/custom-theme";
import { RENDERER_OPERATION } from "../../../../config/ipc/operations/renderer-operation";
import { reportRendererOperation } from "../../../client/state/transport";
import { THEMES, THEME_MODES } from "../../../../config/settings/appearance/appearance";
import { UI_TARGETS } from "../../../../config/ui/navigation/navigation";
import { iconUrl } from "../../../../config/ui/assets";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { SettingTiming } from "../../../components/settings/setting-timing";
import { SettingsSection } from "../../../components/settings/settings-section";
import type { SettingsProps } from "../../../client/settings/settings-types";

type ThemeProps = Pick<SettingsProps, "appearance" | "transferTheme" | "changePreset" | "changeBackground" | "backgroundPreview" | "previewTheme" | "themeDefaults" | "text" | "change" | "busy">;

export const ThemeSettings = memo(function ThemeSettings(props: ThemeProps) {
  return <ThemeFields key={`${props.appearance.theme}-${JSON.stringify(props.appearance.customTheme)}`} {...props} />;
});

function ThemeFields({ appearance, transferTheme, changePreset, changeBackground, backgroundPreview, previewTheme, themeDefaults, text, change, busy }: ThemeProps) {
  const [draft, setDraft] = useState(appearance.customTheme);
  const dirty = !sameCustomTheme(draft, appearance.customTheme);
  const sampleColors = { ...themeDefaults[draft.base], ...draft.colors };
  const contrastTargets = [sampleColors.background, sampleColors.panel, sampleColors.sidebar].filter((color): color is string => color !== undefined);
  const lowTextContrast = [sampleColors["text-primary"], sampleColors["text-secondary"]].some((color) => color !== undefined && contrastTargets.some((background) => themeContrast(color, background) < THEME_CONTRAST.text));
  const accent = sampleColors.accent;
  const lowFocusContrast = accent !== undefined && contrastTargets.some((background) => themeContrast(accent, background) < THEME_CONTRAST.focus);
  const contrastDetails = [text({ id: "ui.theme.sample.contrast" })];

  if (lowTextContrast) contrastDetails.push(text({ id: "ui.theme.sample.low_text" }));
  if (lowFocusContrast) contrastDetails.push(text({ id: "ui.theme.sample.low_focus" }));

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
      <div className="settings-paired-fields settings-aligned-fields">
        <div className="settings-unframed-column settings-unframed-column--two-rows">
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.theme}>{text({ id: "ui.theme" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.theme.timing} text={text} /></span>
            <select id={UI_TARGETS.theme} value={appearance.theme} disabled={busy} onChange={(event) => {
              const theme = THEME_MODES.find((value) => value === event.currentTarget.value);
              if (theme) change({ ...appearance, theme });
            }}>
              {THEME_MODES.map((theme) => (<option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>))}
            </select>
          </div>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.customTheme}>{text({ id: "ui.theme.custom.base" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.customTheme.timing} text={text} /></span>
            <select id={UI_TARGETS.customTheme} value={draft.base} disabled={busy} onChange={(event) => {
              const base = THEMES.find((theme) => theme === event.currentTarget.value);
              if (base) setDraft({ ...draft, base });
            }}>
              {THEMES.map((theme) => <option key={theme} value={theme}>{text({ id: `ui.theme.${theme}` })}</option>)}
            </select>
          </div>
        </div>
        <ThemeScheduleFields key={`${appearance.themeSchedule.light}-${appearance.themeSchedule.dark}`} appearance={appearance} text={text} change={change} busy={busy} />
      </div>
      <ThemePresetSettings appearance={appearance} text={text} changePreset={changePreset} transferTheme={transferTheme} busy={busy} />
    </SettingsSection>
    <SettingsSection category="theme" section="colors" text={text} titleAction={<SettingTiming timing={APPEARANCE_SETTINGS.customTheme.timing} text={text} description={{ id: "ui.theme.custom.colors.help" }} details={contrastDetails} />}>
      <form className="settings-category-fields" onSubmit={(event) => {
        event.preventDefault();

        if (!busy && dirty) change({ ...appearance, customTheme: draft });
      }}>
        <div className="theme-color-grid settings-aligned-fields">
          {THEME_COLOR_ROLES.map((role) => {
            const value = draft.colors[role] ?? (role.startsWith("gain-") ? draft.colors["text-primary"] : undefined) ?? themeDefaults[draft.base][role];
            const target = themeColorTarget(role);
            return (<div className="field" key={role}>
              <label htmlFor={target}>{text({ id: `ui.theme.color.${role}` })}</label>
              <div className="settings-control-with-undo">
                {value !== undefined && <input id={target} type="color" value={value} disabled={busy} onChange={(event) => setColor(role, event.currentTarget.value)} />}
                <TooltipTarget description={text({ id: "ui.theme.color.inherit" })}><button className="settings-undo" type="button" aria-label={text({ id: "ui.theme.color.inherit" })} disabled={busy || draft.colors[role] === undefined} onClick={() => setColor(role, undefined)}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
              </div>
            </div>);
          })}
        </div>
        <div className="settings-paired-actions">
          <button type="submit" className="quiet-button" disabled={busy || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
          <button type="button" className="quiet-button" disabled={busy || !dirty} onClick={cancel}>{text({ id: "ui.cancel" })}</button>
        </div>
      </form>
    </SettingsSection>
    <ThemeVisualSettings appearance={appearance} text={text} change={change} busy={busy} />
    <ThemeBackgroundSettings appearance={appearance} text={text} changeBackground={changeBackground} backgroundPreview={backgroundPreview} busy={busy} />
    <SettingsSection category="theme" section="accessibility" text={text}>
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={UI_TARGETS.highContrast}>{text({ id: "ui.theme.contrast" })}</label><SettingTiming timing={APPEARANCE_SETTINGS.highContrast.timing} text={text} description={{ id: "ui.theme.contrast.help" }} /></span>
        <select id={UI_TARGETS.highContrast} value={String(appearance.highContrast)} disabled={busy} onChange={(event) => change({ ...appearance, highContrast: event.currentTarget.value === "true" })}>
          <option value="false">{text({ id: "ui.disabled" })}</option>
          <option value="true">{text({ id: "ui.enabled" })}</option>
        </select>
      </div>
    </SettingsSection>
  </>);
}

function ThemeScheduleFields({ appearance, text, change, busy }: Pick<SettingsProps, "appearance" | "text" | "change" | "busy">) {
  const [schedule, setSchedule] = useState(appearance.themeSchedule);
  const valid = isThemeSchedule(schedule);
  const dirty = !sameThemeSchedule(schedule, appearance.themeSchedule);

  const target = UI_TARGETS.themeSchedule;
  const label = `${target}-label`;
  const darkTarget = `${target}-dark`;

  return (<form className="settings-framed-column" aria-labelledby={label} onSubmit={(event) => {
    event.preventDefault();

    if (!busy && valid && dirty) change({ ...appearance, themeSchedule: schedule });
  }}>
    <div className="field">
      <label htmlFor={target}>{text({ id: "ui.theme.schedule.light" })}</label>
      <input id={target} type="time" required aria-invalid={!valid} value={schedule.light} disabled={busy} onChange={(event) => setSchedule({ ...schedule, light: event.currentTarget.value })} />
    </div>
    <div className="field">
      <label htmlFor={darkTarget}>{text({ id: "ui.theme.schedule.dark" })}</label>
      <input id={darkTarget} type="time" required aria-invalid={!valid} value={schedule.dark} disabled={busy} onChange={(event) => setSchedule({ ...schedule, dark: event.currentTarget.value })} />
    </div>
    <div className="field">
      <span className="contextual-help-anchor"><span id={label}>{text({ id: "ui.theme.scheduled" })}</span><SettingTiming timing={APPEARANCE_SETTINGS.themeSchedule.timing} text={text} description={{ id: "ui.theme.schedule.invalid" }} /></span>
      <button type="submit" className="quiet-button" disabled={busy || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
    </div>
  </form>);
}
