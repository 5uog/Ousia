/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { NOTIFICATION_PREFERENCES, NOTIFICATION_SWITCHES, NOTIFICATION_SWITCH_LOGS, isNotificationChange, sameQuietHours } from "../../../config/settings/notifications/desktop";
import type { NotificationChange, NotificationSnapshot } from "../../../config/settings/notifications/desktop";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";
import type { Storage } from "../../../storage/entry";

export function createNotificationSettings(settings: Storage["settings"], supported: () => boolean) {
  let record = settings.readVersioned(NOTIFICATION_PREFERENCES);

  return {
    snapshot: (): NotificationSnapshot => ({ ...record, supported: supported() }),
    change(change: NotificationChange): Message<LogId>[] {
      if (!isNotificationChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const value = change.value;
      const messages: Message<LogId>[] = [];

      for (const field of NOTIFICATION_SWITCHES) {
        if (record.value[field] !== value[field]) messages.push({ id: NOTIFICATION_SWITCH_LOGS[field][value[field] ? "enabled" : "disabled"] });
      }

      if (!sameQuietHours(record.value.quietHours, value.quietHours)) {
        messages.push(value.quietHours === null ? { id: "log.notifications.quietHours.disabled" } : {
          id: "log.notifications.quietHours.saved",
          params: { ...value.quietHours }
        });
      }

      if (!messages.length) return messages;

      record = settings.writeVersioned(NOTIFICATION_PREFERENCES, record.revision, value);

      return messages;
    }
  };
}

export type NotificationSettings = ReturnType<typeof createNotificationSettings>;
