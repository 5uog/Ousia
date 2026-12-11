/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SOUND_PLAYBACK_MODE, soundGain, soundKind } from "../../../config/settings/notifications/sound";
import type { SoundFailure, SoundPlayback, SoundPlaybackMode, SoundPreferences } from "../../../config/settings/notifications/sound";
import { DIAGNOSTIC_LIMIT } from "../../../config/event-stream/logging";
import { soundUrl } from "../../../config/ui/assets";
import { diagnosticOf } from "../../../config/shared/messages/failure";

export function createSoundPlayer(failed: (failure: SoundFailure) => void, mode: SoundPlaybackMode) {
  let active: {
    audio: HTMLAudioElement;
    id: SoundPlayback["id"]
  } | null = null;
  const pending: SoundPlayback[] = [];

  function release() {
    const audio = active?.audio;
    if (!audio) return;

    active = null;
    audio.onended = null;
    audio.onerror = null;
    audio.pause();
    audio.removeAttribute("src");
    audio.load();
  }

  function stop() {
    pending.length = 0;
    release();
  }

  function advance() {
    if (active) return;

    const value = pending.shift();
    if (!value) return;

    let audio: HTMLAudioElement;
    try {
      audio = new Audio();
    } catch (error) {
      failed({ id: value.id, detail: diagnosticOf(error).slice(0, DIAGNOSTIC_LIMIT) });
      advance();
      return;
    }
    active = { audio, id: value.id };

    const finish = (detail?: string) => {
      if (active?.audio !== audio) return;

      release();
      if (detail !== undefined) failed({ id: value.id, detail: detail.slice(0, DIAGNOSTIC_LIMIT) });
      advance();
    };

    audio.onended = () => finish();
    audio.onerror = () => finish(audio.error ? `${audio.error.code}: ${audio.error.message}` : "");

    try {
      audio.volume = value.gain;
      audio.src = soundUrl(value.id);
      void audio.play().catch((error: unknown) => finish(diagnosticOf(error)));
    } catch (error) {
      finish(diagnosticOf(error));
    }
  }

  function play(value: SoundPlayback) {
    if (mode === SOUND_PLAYBACK_MODE.preview) stop();
    if (value.gain === 0) return;

    pending.push(value);
    advance();
  }

  function setPreferences(preferences: SoundPreferences) {
    if (preferences.volume === 0) {
      stop();
      return;
    }

    for (let index = pending.length - 1; index >= 0; index -= 1) {
      const value = pending[index]!;
      const gain = soundGain(preferences, soundKind(value.id));
      if (gain === 0) pending.splice(index, 1);
      else pending[index] = { ...value, gain };
    }

    if (active) {
      const gain = soundGain(preferences, soundKind(active.id));
      if (gain === 0) release();
      else active.audio.volume = gain;
    }

    advance();
  }

  return { play, stop, setPreferences };
}
