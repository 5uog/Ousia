/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useLayoutEffect, useMemo } from "react";
import { SOUND_FIELDS, SOUND_KINDS, SOUND_LOCATION, SOUND_NONE, SOUND_PLAYBACK_MODE, SOUND_PREFERENCES, isSoundSelection, soundLabel, soundOptions, soundPlayback } from "../../../../config/settings/notifications/sound";
import type { SoundPreferences } from "../../../../config/settings/notifications/sound";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { createSoundPlayer } from "../../../client/notifications/sound";
import { reportSoundFailure } from "../../../client/state/transport";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";

type Props = Pick<SettingsProps, "sound" | "changeSound" | "text" | "busy">;

export const SoundSettings = memo(function SoundSettings({ sound, changeSound, text, busy }: Props) {
  const { value, revision } = sound;
  const { enabled } = SOUND_FIELDS;
  const preview = useMemo(() => createSoundPlayer(reportSoundFailure, SOUND_PLAYBACK_MODE.preview), []);
  useLayoutEffect(() => () => preview.stop(), [preview]);

  const change = (next: SoundPreferences) => void changeSound({ expectedRevision: revision, value: next });

  return (<SettingsSection {...SOUND_LOCATION} text={text}>
    <div className="settings-category-fields">
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={enabled.target}>{text({ id: enabled.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: enabled.help }} /></span>
        <button id={enabled.target} type="button" role="switch" className="setting-switch" aria-checked={value.enabled} aria-label={text({ id: enabled.label })} disabled={busy} onClick={() => change({ ...value, enabled: !value.enabled })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: value.enabled ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      <div className="settings-paired-fields settings-aligned-fields">
        {SOUND_KINDS.map((kind) => {
          const field = SOUND_FIELDS[kind];
          const current = value[kind];

          return (<div key={kind} className="field">
            <span className="contextual-help-anchor"><label htmlFor={field.target}>{text({ id: field.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: field.help }} /></span>
            <div className="field-action-row">
              <select id={field.target} value={current} disabled={busy} onChange={(event) => {
                const selected = event.currentTarget.value;
                if (isSoundSelection(kind, selected)) change({ ...value, [kind]: selected });
              }}>
                {soundOptions(kind).map((option) => <option key={option} value={option}>{text({ id: soundLabel(option) })}</option>)}
              </select>
              <button className="quiet-button" type="button" disabled={busy || current === SOUND_NONE} aria-label={text({
                id: "ui.notifications.sound.preview.label",
                params: {
                setting: { id: field.label }
              }
              })} onClick={() => {
                const playback = soundPlayback(value, kind, true);
                if (playback) preview.play(playback);
              }}>{text({ id: "ui.notifications.sound.preview" })}</button>
            </div>
          </div>);
        })}
      </div>
    </div>
  </SettingsSection>);
});
