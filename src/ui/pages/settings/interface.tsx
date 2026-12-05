/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { INTERFACE_LOCATION, INTERFACE_LABELS, UI_SCALE, isUiScale } from "../../../config/settings/interface";
import type { InterfaceField } from "../../../config/settings/interface";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy">;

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

export function InterfaceSettings(props: Props) {
  return (<SettingsSection {...INTERFACE_LOCATION} text={props.text}>
    <div className="settings-category-fields">
      <ScaleField key={props.appearance.typography.uiScale} {...props} />
    </div>
  </SettingsSection>);
}
