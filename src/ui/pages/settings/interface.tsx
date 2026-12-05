/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { INTERFACE_LOCATION, INTERFACE_LABELS, UI_SCALE, isUiScale, DEFAULT_FONT } from "../../../config/settings/interface";
import type { InterfaceField } from "../../../config/settings/interface";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy" | "localFonts">;

function FieldLabel({ field, text }: Pick<Props, "text"> & {
  field: InterfaceField
}) {
  return (<span className="contextual-help-anchor">
    <label htmlFor={field}>{text({ id: INTERFACE_LABELS[field] })}</label>
    <SettingTiming timing={APPEARANCE_SETTINGS.typography.timing} text={text} description={{ id: `ui.interface.${field}.help` }} />
  </span>);
}

function ScaleField({ appearance, text, change, busy }: Props) {
  const [draft, setDraft] = useState(String(appearance.typography.uiScale));
  const value = draft.trim() ? Number(draft) : NaN;

  return (<form className="field" onSubmit={(event) => {
    event.preventDefault();
    if (!busy && isUiScale(value) && value !== appearance.typography.uiScale) change({
      ...appearance,
      typography: { ...appearance.typography, uiScale: value }
    });
  }}>
    <FieldLabel field="uiScale" text={text} />
    <div className="field-action-row">
      <input id="uiScale" type="number" min={UI_SCALE.minimum} max={UI_SCALE.maximum} step={UI_SCALE.step} value={draft} disabled={busy} aria-invalid={!isUiScale(value)} onChange={(event) => setDraft(event.currentTarget.value)} />
      <button type="submit" className="quiet-button" disabled={busy || !isUiScale(value) || value === appearance.typography.uiScale}>{text({ id: "ui.desktop.apply" })}</button>
    </div>
  </form>);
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

export function InterfaceSettings(props: Props) {
  return (<SettingsSection {...INTERFACE_LOCATION} text={props.text}>
    <div className="settings-category-fields">
      <ScaleField key={props.appearance.typography.uiScale} {...props} />
      <FontField {...props} />
    </div>
  </SettingsSection>);
}
