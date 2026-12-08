/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UPDATE_PREFERENCES, UPDATE_SETTINGS, updateTarget } from "../../../../config/settings/updates/preferences";
import type { UpdatePreferences } from "../../../../config/settings/updates/preferences";
import type { Message, ParameterlessMessageId } from "../../../../config/shared/messages/types";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { SettingTiming } from "../../../components/settings/setting-timing";

type ControlProps = Pick<SettingsProps, "busy" | "text"> & {
  value: UpdatePreferences;
  change: (value: UpdatePreferences) => void
};
type BooleanKey = { [K in keyof UpdatePreferences]: UpdatePreferences[K] extends boolean ? K : never }[keyof UpdatePreferences];

export function UpdateSettingLabel({ setting, text, detail }: Pick<ControlProps, "text"> & {
  setting: keyof UpdatePreferences;
  detail?: Message | undefined
}) {
  const definition = UPDATE_SETTINGS[setting];
  return (<span className="contextual-help-anchor"><span id={`${updateTarget(setting)}-label`}>{text({ id: definition.label })}</span><SettingTiming timing={UPDATE_PREFERENCES.timing} text={text} description={{ id: definition.help }} details={detail ? [text(detail)] : []} /></span>);
}

export function UpdateSwitch({ setting, value, change, text, busy, detail }: ControlProps & {
  setting: BooleanKey;
  detail?: Message | undefined
}) {
  const checked = value[setting];
  return (<div className="field">
    <UpdateSettingLabel setting={setting} text={text} detail={detail} />
    <button id={updateTarget(setting)} className="setting-switch" type="button" role="switch" aria-checked={checked} aria-labelledby={`${updateTarget(setting)}-label`} disabled={busy} onClick={() => change({ ...value, [setting]: !checked })}>
      <span className="setting-switch-track" aria-hidden="true" />
      <span>{text({ id: checked ? "ui.enabled" : "ui.disabled" })}</span>
    </button>
  </div>);
}

export function UpdateSelect<K extends "interval" | "channel" | "applyTiming">({ setting, value, change, text, busy, choices, labels }: ControlProps & {
  setting: K;
  choices: readonly UpdatePreferences[K][];
  labels: Readonly<Record<UpdatePreferences[K], ParameterlessMessageId>>
}) {
  return (<div className="field">
    <UpdateSettingLabel setting={setting} text={text} />
    <select id={updateTarget(setting)} aria-labelledby={`${updateTarget(setting)}-label`} value={value[setting]} disabled={busy} onChange={(event) => {
      const selected = choices.find((choice) => choice === event.target.value);
      if (selected) change({ ...value, [setting]: selected });
    }}>
      {choices.map((choice) => <option key={choice} value={choice}>{text({ id: labels[choice] })}</option>)}
    </select>
  </div>);
}
