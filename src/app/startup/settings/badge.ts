/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BADGE_PREFERENCES, isBadgeChange } from "../../../config/settings/notifications/badge";
import type { BadgeChange } from "../../../config/settings/notifications/badge";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";
import type { Storage } from "../../../storage/entry";

export function createBadgeSettings(settings: Storage["settings"]) {
  let record = settings.readVersioned(BADGE_PREFERENCES);

  return {
    snapshot: () => record,
    change(change: BadgeChange): Message<LogId>[] {
      if (!isBadgeChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });

      const { visible } = change.value;
      const messages: Message<LogId>[] = [];

      if (visible !== record.value.visible) messages.push({ id: visible ? "log.notifications.badge.visible" : "log.notifications.badge.hidden" });

      if (!messages.length) return messages;

      record = settings.writeVersioned(BADGE_PREFERENCES, record.revision, { visible });

      return messages;
    }
  };
}

export type BadgeSettings = ReturnType<typeof createBadgeSettings>;
