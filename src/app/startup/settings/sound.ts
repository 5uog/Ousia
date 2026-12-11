/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SOUND_FIELDS, SOUND_KINDS, SOUND_PREFERENCES, SOUND_SWITCH_LOGS, isSoundChange, soundLabel } from "../../../config/settings/notifications/sound";
import type { SoundChange } from "../../../config/settings/notifications/sound";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";
import type { Storage } from "../../../storage/entry";

export function createSoundSettings(settings: Storage["settings"]) {
  let record = settings.readVersioned(SOUND_PREFERENCES);

  return {
    snapshot: () => record,
    change(change: SoundChange): Message<LogId>[] {
      if (!isSoundChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const value = change.value;
      const messages: Message<LogId>[] = [];
      if (record.value.enabled !== value.enabled) messages.push({ id: SOUND_SWITCH_LOGS[value.enabled ? "enabled" : "disabled"] });

      for (const kind of SOUND_KINDS) {
        if (record.value[kind] === value[kind]) continue;

        messages.push({
          id: "log.notifications.sound.selected",
          params: {
            setting: { id: SOUND_FIELDS[kind].label },
            source: { id: soundLabel(value[kind]) }
          }
        });
      }
      if (record.value.volume !== value.volume) messages.push({
        id: "log.notifications.sound.volume.saved",
        params: { percent: value.volume }
      });
      if (!messages.length) return messages;

      record = settings.writeVersioned(SOUND_PREFERENCES, record.revision, value);
      return messages;
    }
  };
}

export type SoundSettings = ReturnType<typeof createSoundSettings>;
