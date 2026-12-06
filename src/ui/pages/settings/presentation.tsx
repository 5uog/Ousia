/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { useState } from "react";
import { TOOLTIP_DELAY, isTooltipDelay, PRESENTATION_LABELS, presentationTarget } from "../../../config/settings/presentation";
import type { PresentationField, PresentationValues } from "../../../config/settings/presentation";
import { APPEARANCE_SETTINGS } from "../../../config/settings/appearance-definition";
import { SettingsSection } from "../../components/settings-section";
import { SettingTiming } from "../../components/setting-timing";
import type { SettingsProps } from "../../client/settings-types";

type Props = Pick<SettingsProps, "appearance" | "text" | "change" | "busy">;
type BooleanField = { [K in PresentationField]: PresentationValues[K] extends boolean ? K : never }[PresentationField];

function FieldLabel({ field, text }: Pick<Props, "text"> & {
  field: PresentationField
}) {
  return (<span className="contextual-help-anchor"><label htmlFor={presentationTarget(field)}>{text({ id: PRESENTATION_LABELS[field] })}</label><SettingTiming timing={APPEARANCE_SETTINGS.presentation.timing} text={text} description={{ id: `ui.interface.${field}.help` }} /></span>);
}

function PresentationSwitch({ field, appearance, text, change, busy }: Props & {
  field: BooleanField
}) {
  const checked = appearance.presentation[field];
  return (<div className="field">
    <FieldLabel field={field} text={text} />
    <button id={presentationTarget(field)} className="setting-switch" type="button" role="switch" aria-checked={checked} aria-label={text({ id: PRESENTATION_LABELS[field] })} disabled={busy} onClick={() => change({
      ...appearance,
      presentation: { ...appearance.presentation, [field]: !checked }
    })}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
    </button>
  </div>);
}

function TooltipDelayField({ appearance, text, change, busy }: Props) {
  const current = appearance.presentation.tooltipDelay;
  const [draft, setDraft] = useState(String(current));
  const value = draft.trim() ? Number(draft) : NaN;
  const valid = isTooltipDelay(value);

  function commit() {
    setDraft(String(current));
    if (!valid || busy || current === value) return;

    change({
      ...appearance,
      presentation: { ...appearance.presentation, tooltipDelay: value }
    });
  }

  return (<div className="field">
    <FieldLabel field="tooltipDelay" text={text} />
    <input id={presentationTarget("tooltipDelay")} type="number" min={TOOLTIP_DELAY.minimum} max={TOOLTIP_DELAY.maximum} step={TOOLTIP_DELAY.step} value={draft} disabled={busy} aria-invalid={!valid} onChange={(event) => setDraft(event.currentTarget.value)} onBlur={commit} onKeyDown={(event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        commit();
      }
      else if (event.key === "Escape") {
        event.preventDefault();
        setDraft(String(current));
      }
    }} />
  </div>);
}

export function PresentationSettings(props: Props) {
  return (<SettingsSection category="interface" section="auxiliary" text={props.text}>
    <div className="settings-paired-fields settings-aligned-fields">
      <div className="settings-unframed-column settings-unframed-column--two-rows">
        <PresentationSwitch {...props} field="statusBar" />
      </div>
      <div className="settings-framed-column">
        <PresentationSwitch {...props} field="tooltips" />
        <TooltipDelayField key={props.appearance.presentation.tooltipDelay} {...props} />
        <PresentationSwitch {...props} field="contextHelp" />
      </div>
    </div>
  </SettingsSection>);
}
