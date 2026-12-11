/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { memo, useLayoutEffect, useMemo, useState } from "react";
import { SOUND_FIELDS, SOUND_KINDS, SOUND_LOCATION, SOUND_NONE, SOUND_PLAYBACK_MODE, SOUND_PREFERENCES, SOUND_VOLUME, isSoundSelection, isSoundVolume, soundGain, soundLabel, soundOptions, soundPlayback } from "../../../../config/settings/notifications/sound";
import type { SoundPreferences } from "../../../../config/settings/notifications/sound";
import { iconUrl } from "../../../../config/ui/assets";
import type { SettingsProps } from "../../../client/settings/settings-types";
import { createSoundPlayer } from "../../../client/notifications/sound";
import { reportSoundFailure } from "../../../client/state/transport";
import { SettingsSection } from "../../../components/settings/settings-section";
import { SettingTiming } from "../../../components/settings/setting-timing";
import { TooltipTarget } from "../../../components/overlays/contextual-help";

type Props = Pick<SettingsProps, "sound" | "changeSound" | "text" | "busy">;

export const SoundSettings = memo(function SoundSettings({ sound, changeSound, text, busy }: Props) {
  const { value, revision } = sound;
  const { enabled } = SOUND_FIELDS;
  const preview = useMemo(() => createSoundPlayer(reportSoundFailure, SOUND_PLAYBACK_MODE.preview), []);
  useLayoutEffect(() => () => preview.stop(), [preview]);
  useLayoutEffect(() => preview.setGain(soundGain(value.volume)), [preview, value.volume]);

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
          const previewLabel = text({
            id: "ui.notifications.sound.preview.label",
            params: {
              setting: { id: field.label }
            }
          });

          return (<div key={kind} className="field">
            <span className="contextual-help-anchor"><label htmlFor={field.target}>{text({ id: field.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: field.help }} /></span>
            <div className="settings-control-with-undo">
              <select id={field.target} value={current} disabled={busy} onChange={(event) => {
                const selected = event.currentTarget.value;
                if (isSoundSelection(kind, selected)) change({ ...value, [kind]: selected });
              }}>
                {soundOptions(kind).map((option) => <option key={option} value={option}>{text({ id: soundLabel(option) })}</option>)}
              </select>
              <TooltipTarget description={previewLabel}><button className="settings-undo" type="button" disabled={busy || current === SOUND_NONE} aria-label={previewLabel} onClick={() => {
                const playback = soundPlayback(value, kind, true);
                if (playback) preview.play(playback);
              }}><img src={iconUrl("play")} alt="" aria-hidden="true" /></button></TooltipTarget>
            </div>
          </div>);
        })}
      </div>
      <SoundVolumeField key={value.volume} volume={value.volume} text={text} busy={busy} change={(volume) => change({ ...value, volume })} />
    </div>
  </SettingsSection>);
});

function SoundVolumeField({ volume, text, busy, change }: Pick<Props, "text" | "busy"> & {
  volume: number;
  change: (volume: number) => void
}) {
  const field = SOUND_FIELDS.volume;
  const [draft, setDraft] = useState(String(volume));
  const next = draft.trim() === "" ? NaN : Number(draft);
  const valid = isSoundVolume(next);

  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={field.target}>{text({ id: field.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: field.help }} /></span>
    <form className="field-action-row" onSubmit={(event) => {
      event.preventDefault();
      if (!busy && valid && next !== volume) change(next);
    }}>
      <input id={field.target} type="number" min={SOUND_VOLUME.minimum} max={SOUND_VOLUME.maximum} step={SOUND_VOLUME.step} value={draft} aria-invalid={!valid} disabled={busy} onChange={(event) => setDraft(event.currentTarget.value)} />
      <button className="quiet-button" type="submit" disabled={busy || !valid || next === volume}>{text({ id: "ui.desktop.apply" })}</button>
    </form>
  </div>);
}
