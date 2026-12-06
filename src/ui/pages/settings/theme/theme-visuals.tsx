/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { useState } from "react";
import { iconUrl } from "../../../../config/ui/assets";
import type { ThemeVisualKey } from "../../../../config/settings/theme/theme-visuals";
import { RENDERER_OPERATION } from "../../../../config/ipc/operations/renderer-operation";
import { reportRendererOperation } from "../../../client/state/transport";
import { CORNER_PRESETS, isThemeVisualValue, sameThemeVisuals, THEME_PERCENT, THEME_EFFECT_KEYS, THEME_VISUALS } from "../../../../config/settings/theme/theme-visuals";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy">;

export function ThemeVisualSettings(props: Props) {
  return <VisualFields key={JSON.stringify(THEME_EFFECT_KEYS.map((key) => props.appearance.visuals[key]))} {...props} />;
}

function effectDraft(appearance: Props["appearance"]) {
  return Object.fromEntries(THEME_EFFECT_KEYS.map((key) => [key, String(appearance.visuals[key])]));
}

function VisualFields({ appearance, text, change, busy }: Props) {
  const [draft, setDraft] = useState(() => effectDraft(appearance));

  const values = { ...appearance.visuals, ...Object.fromEntries(THEME_EFFECT_KEYS.map((key) => [key, draft[key]?.trim() ? Number(draft[key]) : NaN])) };
  const valid = THEME_EFFECT_KEYS.every((key) => isThemeVisualValue(key, values[key]));
  const dirty = !sameThemeVisuals(values, appearance.visuals);

  return (<SettingsSection category="theme" section="effects" text={text}>
    <form className="settings-category-fields" onSubmit={(event) => {
      event.preventDefault();

      if (!busy && valid && dirty) change({ ...appearance, visuals: values });
    }}>
      <div className="settings-paired-fields settings-aligned-fields">
        {THEME_EFFECT_KEYS.map((key) => <ThemeVisualField key={key} visual={key} value={draft[key] ?? ""} text={text} busy={busy} change={(value) => setDraft((current) => ({ ...current, [key]: value }))} />)}
      </div>
      <div className="settings-paired-actions settings-paired-actions--label-gap">
        <button type="submit" className="quiet-button" disabled={busy || !valid || !dirty}>{text({ id: "ui.desktop.apply" })}</button>
        <button type="button" className="quiet-button" disabled={busy || !dirty} onClick={() => {
          setDraft(effectDraft(appearance));
          reportRendererOperation(RENDERER_OPERATION.visualsCancelled);
        }}>{text({ id: "ui.cancel" })}</button>
      </div>
    </form>
  </SettingsSection>);
}

export function ThemeVisualField({ visual, value, text, busy, change }: Pick<SettingsProps, "text" | "busy"> & {
  visual: ThemeVisualKey;
  value: string;
  change: (value: string) => void
}) {
  const definition = THEME_VISUALS[visual];
  const initial = String(definition.initial);
  const valid = value.trim() !== "" && isThemeVisualValue(visual, Number(value));
  const presetList = visual === "cornerScale" ? `${visual}-presets` : undefined;
  const reset = text({ id: "ui.theme.visual.reset" });

  return (<div className="field">
    <span className="contextual-help-anchor">
      <label htmlFor={visual}>{text({ id: `ui.theme.visual.${visual}` })}</label>
      <SettingTiming timing={APPEARANCE_SETTINGS.visuals.timing} text={text} description={{ id: `ui.theme.visual.${visual}.help` }} />
    </span>
    <div className="settings-control-with-undo">
      <input id={visual} list={presetList} type="number" min={definition.minimum} max={definition.maximum} step={THEME_PERCENT.step} value={value} required aria-invalid={!valid} disabled={busy} onChange={(event) => change(event.currentTarget.value)} />
      <TooltipTarget description={reset}><button className="settings-undo" type="button" aria-label={reset} disabled={busy || value === initial} onClick={() => change(initial)}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
    </div>
    {presetList && <datalist id={presetList}>{Object.entries(CORNER_PRESETS).map(([name, preset]) => <option key={name} value={preset} label={text({ id: `ui.theme.corner.${name as keyof typeof CORNER_PRESETS}` })} />)}</datalist>}
  </div>);
}
