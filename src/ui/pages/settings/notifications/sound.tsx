/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Fragment, memo, useLayoutEffect, useMemo, useRef, useState } from "react";
import { SOUND_FIELDS, SOUND_KINDS, SOUND_LOCATION, SOUND_NONE, SOUND_PLAYBACK_MODE, SOUND_PREFERENCES, SOUND_VOLUME, isSoundSelection, isSoundVolume, soundLabel, soundOptions, soundPlayback, soundVolumeField } from "../../../../config/settings/notifications/sound";
import type { SoundPreferences, SoundVolumeField } from "../../../../config/settings/notifications/sound";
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
  useLayoutEffect(() => preview.setPreferences(value), [preview, value]);

  const change = (next: SoundPreferences) => changeSound({ expectedRevision: revision, value: next });
  const volumeField = (key: SoundVolumeField) => <SoundVolumeControl field={key} volume={value[key]} text={text} busy={busy} change={(volume) => change({ ...value, [key]: volume })} />;

  return (<SettingsSection {...SOUND_LOCATION} text={text}>
    <div className="settings-paired-fields settings-aligned-fields settings-sound-fields">
      <div className="field">
        <span className="contextual-help-anchor"><label htmlFor={enabled.target}>{text({ id: enabled.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: enabled.help }} /></span>
        <button id={enabled.target} type="button" role="switch" className="setting-switch" aria-checked={value.enabled} aria-label={text({ id: enabled.label })} disabled={busy} onClick={() => void change({ ...value, enabled: !value.enabled })}>
          <span className="setting-switch-track" aria-hidden="true" />
          <span>{text({ id: value.enabled ? "ui.enabled" : "ui.disabled" })}</span>
        </button>
      </div>
      {volumeField("volume")}
      {SOUND_KINDS.map((kind) => {
        const field = SOUND_FIELDS[kind];
        const current = value[kind];
        const previewLabel = text({
          id: "ui.notifications.sound.preview.label",
          params: {
            setting: { id: field.label }
          }
        });

        return (<Fragment key={kind}>
          <div className="field">
            <span className="contextual-help-anchor"><label htmlFor={field.target}>{text({ id: field.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: field.help }} /></span>
            <div className="settings-control-with-undo">
              <select id={field.target} value={current} disabled={busy} onChange={(event) => {
                const selected = event.currentTarget.value;
                if (isSoundSelection(kind, selected)) void change({ ...value, [kind]: selected });
              }}>
                {soundOptions(kind).map((option) => <option key={option} value={option}>{text({ id: soundLabel(option) })}</option>)}
              </select>
              <TooltipTarget description={previewLabel}><button className="settings-undo" type="button" disabled={busy || current === SOUND_NONE} aria-label={previewLabel} onClick={() => {
                const playback = soundPlayback(value, kind, true);
                if (playback) preview.play(playback);
              }}><img src={iconUrl("play")} alt="" aria-hidden="true" /></button></TooltipTarget>
            </div>
          </div>
          {volumeField(soundVolumeField(kind))}
        </Fragment>);
      })}
    </div>
  </SettingsSection>);
});

function SoundVolumeControl({ field, volume, text, busy, change }: Pick<Props, "text" | "busy"> & {
  field: SoundVolumeField;
  volume: number;
  change: (volume: number) => Promise<boolean>
}) {
  const definition = SOUND_FIELDS[field];
  const input = useRef<HTMLInputElement>(null);
  const [draft, setDraft] = useState(volume);

  useLayoutEffect(() => setDraft(volume), [volume]);
  useLayoutEffect(() => {
    const element = input.current;
    if (!element) return;

    const commit = () => {
      const next = element.valueAsNumber;
      if (busy || !isSoundVolume(next) || next === volume) {
        setDraft(volume);
        return;
      }

      void change(next).then((saved) => {
        if (!saved) setDraft(volume);
      });
    };

    element.addEventListener("change", commit);
    return () => element.removeEventListener("change", commit);
  }, [busy, change, volume]);

  const percent = text({
    id: "ui.interface.percent",
    params: { value: draft }
  });

  return (<div className="field">
    <span className="contextual-help-anchor"><label htmlFor={definition.target}>{text({ id: definition.label })}</label><SettingTiming timing={SOUND_PREFERENCES.timing} text={text} description={{ id: definition.help }} /></span>
    <div className="settings-sound-volume">
      <input ref={input} id={definition.target} type="range" min={SOUND_VOLUME.minimum} max={SOUND_VOLUME.maximum} step={SOUND_VOLUME.step} value={draft} aria-valuetext={percent} disabled={busy} onChange={(event) => setDraft(event.currentTarget.valueAsNumber)} />
      <output htmlFor={definition.target}>{percent}</output>
    </div>
  </div>);
}
