/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRESENTATION_LABELS, presentationTarget } from "../../../config/settings/presentation";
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

export function PresentationSettings(props: Props) {
  return (<SettingsSection category="interface" section="auxiliary" text={props.text}>
    <div className="settings-paired-fields">
      <PresentationSwitch {...props} field="statusBar" />
      <PresentationSwitch {...props} field="tooltips" />
    </div>
  </SettingsSection>);
}
