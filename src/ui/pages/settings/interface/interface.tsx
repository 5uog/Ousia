/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TooltipTarget } from "../../../components/overlays/contextual-help";
import { memo, useState } from "react";
import { INTERFACE_LOCATION, INTERFACE_LABELS, UI_SCALE, isUiScale, DEFAULT_FONT, BASE_FONT_SIZE, isBaseFontSize, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, DEFAULT_NUMERIC_FONT, numericFontFamily, UI_DENSITIES, isUiDensity } from "../../../../config/settings/interface/interface";
import type { InterfaceField } from "../../../../config/settings/interface/interface";
import { iconUrl } from "../../../../config/ui/assets";
import { APPEARANCE_SETTINGS } from "../../../../config/settings/appearance/appearance-definition";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import type { SettingsProps } from "../../../client/settings/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy" | "localFonts">;

function FieldLabel({ field, text }: Pick<Props, "text"> & {
  field: InterfaceField
}) {
  return (<span className="contextual-help-anchor">
    <label htmlFor={field}>{text({ id: INTERFACE_LABELS[field] })}</label>
    <SettingTiming timing={APPEARANCE_SETTINGS.typography.timing} text={text} description={{ id: `ui.interface.${field}.help` }} />
  </span>);
}

function FontSizeField({ appearance, text, change, busy }: Props) {
  const current = appearance.typography.fontSize;
  const initial = String(BASE_FONT_SIZE.initial);
  const [draft, setDraft] = useState(String(current));
  const value = draft.trim() ? Number(draft) : NaN;
  const valid = isBaseFontSize(value);
  const reset = text({ id: "ui.interface.fontSize.reset" });

  function commit(fontSize: number) {
    setDraft(String(current));
    if (busy || !isBaseFontSize(fontSize) || fontSize === current) return;

    change({
      ...appearance,
      typography: { ...appearance.typography, fontSize }
    });
  }

  return (<div className="field" onBlur={(event) => {
    if (!event.currentTarget.contains(event.relatedTarget)) commit(value);
  }}>
    <FieldLabel field="fontSize" text={text} />
    <div className="settings-control-with-undo">
      <input id="fontSize" type="number" min={BASE_FONT_SIZE.minimum} max={BASE_FONT_SIZE.maximum} step={BASE_FONT_SIZE.step} value={draft} disabled={busy} aria-invalid={!valid} onChange={(event) => setDraft(event.currentTarget.value)} onKeyDown={(event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          commit(value);
        } else if (event.key === "Escape") {
          event.preventDefault();
          setDraft(String(current));
        }
      }} />
      <TooltipTarget description={reset}><button className="settings-undo" type="button" aria-label={reset} disabled={busy || (current === BASE_FONT_SIZE.initial && draft === initial)} onClick={() => commit(BASE_FONT_SIZE.initial)}><img src={iconUrl("undo")} alt="" aria-hidden="true" /></button></TooltipTarget>
    </div>
  </div>);
}

function ScaleField({ appearance, text, change, busy }: Props) {
  return (<div className="field">
    <FieldLabel field="uiScale" text={text} />
    <select id="uiScale" value={appearance.typography.uiScale} disabled={busy} onChange={(event) => {
      const uiScale = Number(event.currentTarget.value);
      if (isUiScale(uiScale)) change({
        ...appearance,
        typography: { ...appearance.typography, uiScale }
      });
    }}>
      {UI_SCALE.choices.map((value) => <option key={value} value={value}>{text({
        id: "ui.interface.percent",
        params: { value }
      })}</option>)}
    </select>
  </div>);
}

function FontField({ appearance, text, change, busy, localFonts }: Props) {
  const current = appearance.typography.fontFamily;
  const families = localFonts.families ?? [];

  return (<div className="field">
    <FieldLabel field="fontFamily" text={text} />
    <div className="field-action-row">
      <select id="fontFamily" value={current} disabled={busy} onChange={(event) => change({
        ...appearance,
        typography: { ...appearance.typography, fontFamily: event.currentTarget.value }
      })}>
        <option value={DEFAULT_FONT}>{text({ id: "ui.interface.fontDefault" })}</option>
        {current !== DEFAULT_FONT && !families.includes(current) && (<option value={current} disabled>{current}</option>)}
        {families.map((family) => <option key={family} value={family}>{family}</option>)}
      </select>
      <button type="button" className="quiet-button" disabled={busy || localFonts.loading} onClick={() => void localFonts.refresh()}>{text({ id: "ui.interface.fontRefresh" })}</button>
    </div>
  </div>);
}

function NumericFontField({ appearance, text, change, busy, localFonts }: Props) {
  const current = appearance.typography.numericFont;
  const family = numericFontFamily(current);
  const families = localFonts.families ?? [];

  return (<div className="field">
    <FieldLabel field="numericFont" text={text} />
    <select id="numericFont" value={current} disabled={busy} onChange={(event) => change({
      ...appearance,
      typography: { ...appearance.typography, numericFont: event.currentTarget.value }
    })}>
      {NUMERIC_FONT_MODES.map((mode) => <option key={mode} value={mode}>{text({ id: mode === DEFAULT_NUMERIC_FONT ? "ui.interface.fontDefault" : `ui.interface.numericFont.${mode}` })}</option>)}
      {family !== null && !families.includes(family) && (<option value={current} disabled>{family}</option>)}
      {families.map((name) => <option key={name} value={`${NUMERIC_FONT_PREFIX}${name}`}>{name}</option>)}
    </select>
  </div>);
}

function DensityField({ appearance, text, change, busy }: Props) {
  return (<div className="field">
    <FieldLabel field="density" text={text} />
    <select id="density" value={appearance.typography.density} disabled={busy} onChange={(event) => {
      const density = event.currentTarget.value;
      if (isUiDensity(density)) change({
        ...appearance,
        typography: { ...appearance.typography, density }
      });
    }}>
      {UI_DENSITIES.map((density) => <option key={density} value={density}>{text({ id: `ui.interface.density.${density}` })}</option>)}
    </select>
  </div>);
}

function ResetFonts({ appearance, text, change, busy }: Props) {
  const { fontFamily, numericFont } = appearance.typography;
  const reset = text({ id: "ui.interface.resetFonts" });

  return (<button className="quiet-button typography-reset-fonts" type="button" disabled={busy || (fontFamily === DEFAULT_FONT && numericFont === DEFAULT_NUMERIC_FONT)} onClick={() => change({
    ...appearance,
    typography: { ...appearance.typography, fontFamily: DEFAULT_FONT, numericFont: DEFAULT_NUMERIC_FONT }
  })}>{reset}</button>);
}

export const InterfaceSettings = memo(function InterfaceSettings(props: Props) {
  return (<SettingsSection {...INTERFACE_LOCATION} text={props.text}>
    <div className="settings-paired-fields settings-aligned-fields settings-typography-fields">
      <div className="settings-unframed-column settings-unframed-column--two-rows">
        <ScaleField {...props} />
        <DensityField {...props} />
      </div>
      <div className="settings-framed-column typography-fonts">
        <FontField {...props} />
        <NumericFontField {...props} />
        <div className="typography-final-row">
          <FontSizeField key={props.appearance.typography.fontSize} {...props} />
          <ResetFonts {...props} />
        </div>
      </div>
    </div>
  </SettingsSection>);
});
