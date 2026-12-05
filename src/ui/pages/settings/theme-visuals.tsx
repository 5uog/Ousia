/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { RENDERER_OPERATION } from "../../../config/ipc/renderer-operation";
import { reportRendererOperation } from "../../client/transport";
import { BACKGROUND_VISUAL_KEYS, CORNER_PRESETS, isThemeVisualValue, sameThemeVisuals, THEME_PERCENT, THEME_VISUAL_KEYS, THEME_VISUALS } from "../../../config/settings/theme-visuals";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy"> & {
  background?: boolean
};

export function ThemeVisualSettings(props: Props) {
  return <VisualFields key={JSON.stringify(props.appearance.visuals)} {...props} />;
}

function VisualFields({ appearance, text, change, busy, background = false }: Props) {
  const keys = THEME_VISUAL_KEYS.filter((key) => BACKGROUND_VISUAL_KEYS.some((backgroundKey) => backgroundKey === key) === background);
  const [draft, setDraft] = useState(() => Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, String(appearance.visuals[key])])));
  const values = Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, draft[key]?.trim() ? Number(draft[key]) : NaN])) as typeof appearance.visuals;
  const valid = THEME_VISUAL_KEYS.every((key) => isThemeVisualValue(key, values[key]));
  const dirty = !sameThemeVisuals(values, appearance.visuals);

  const fields = (<>
    <form className="settings-category-fields" onSubmit={(event) => {
      event.preventDefault();

      if (!busy && valid && dirty) change({ ...appearance, visuals: values });
    }}>
      <div className="settings-paired-fields settings-aligned-fields">
        {keys.map((key) => (<div className="field" key={key}>
          <span className="contextual-help-anchor"><label htmlFor={key}>{text({ id: `ui.theme.visual.${key}` })}</label><SettingTiming timing={APPEARANCE_SETTINGS.visuals.timing} text={text} description={{ id: `ui.theme.visual.${key}.help` }} /></span>
          <input id={key} list={key === "cornerScale" ? `${key}-presets` : undefined} type="number" min={THEME_VISUALS[key].minimum} max={THEME_VISUALS[key].maximum} step={THEME_PERCENT.step} value={draft[key] ?? ""} required aria-invalid={!isThemeVisualValue(key, values[key])} disabled={busy} onChange={(event) => setDraft({ ...draft, [key]: event.currentTarget.value })} />
          {key === "cornerScale" && <datalist id={`${key}-presets`}>{Object.entries(CORNER_PRESETS).map(([name, value]) => <option key={name} value={value} label={text({ id: `ui.theme.corner.${name as keyof typeof CORNER_PRESETS}` })} />)}</datalist>}
        </div>))}
      </div>
      <div className="settings-paired-actions">
        <button type="submit" className="quiet-button" disabled={busy || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
        <button type="button" className="quiet-button" disabled={busy || !dirty} onClick={() => {
          setDraft(Object.fromEntries(THEME_VISUAL_KEYS.map((key) => [key, String(appearance.visuals[key])])));
          reportRendererOperation(RENDERER_OPERATION.visualsCancelled);
        }}>{text({ id: "ui.cancel" })}</button>
      </div>
    </form>
  </>);
  return background ? fields : <SettingsSection category="theme" section="effects" text={text}>{fields}</SettingsSection>;
}
