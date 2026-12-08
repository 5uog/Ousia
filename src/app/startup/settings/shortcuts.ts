/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Storage } from "../../../storage/entry";
import { SHORTCUT_ACTIONS } from "../../../config/settings/operation/shortcut-actions";
import { reservedShortcuts } from "../../../config/settings/operation/shortcut-key";
import { SHORTCUTS, hasShortcutConflict, isShortcutChange } from "../../../config/settings/operation/shortcuts";
import type { ShortcutChange, ShortcutSnapshot } from "../../../config/settings/operation/shortcuts";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import type { LogId, Message } from "../../../config/shared/messages/types";

export function createShortcuts(settings: Storage["settings"], platform: string = process.platform) {
  const reserved = reservedShortcuts(platform);
  let record = settings.readVersioned(SHORTCUTS);
  let effectiveRevision: number | null = null;

  return {
    snapshot: (): ShortcutSnapshot => ({ record, effectiveRevision, reserved }),
    change(change: ShortcutChange): Message<LogId> | null {
      if (!isShortcutChange(change)) throw new ApplicationFailure({ id: "error.invalid.request" });
      if (change.expectedRevision !== record.revision) throw new ApplicationFailure({ id: "error.settings.conflict" });
      if (record.value[change.action] === change.value) return null;
      if (change.value !== null && hasShortcutConflict(record.value, change.value, reserved, change.action)) throw new ApplicationFailure({ id: "error.shortcuts.conflict" });

      const next = { ...record.value, [change.action]: change.value };

      record = settings.writeVersioned(SHORTCUTS, record.revision, next);
      const action = { id: SHORTCUT_ACTIONS[change.action] } as const;

      return change.value === null ? {
        id: "log.shortcuts.cleared",
        params: { action }
      } : {
        id: "log.shortcuts.saved",
        params: { action, key: change.value }
      };
    },
    clearObservation(): boolean {
      if (effectiveRevision === null) return false;

      effectiveRevision = null;
      return true;
    },
    observe(revision: number): boolean {
      if (revision !== record.revision || effectiveRevision === revision || Object.values(record.value).some((key) => key !== null && reserved.includes(key))) return false;

      effectiveRevision = revision;
      return true;
    }
  };
}

export type ShortcutSettings = ReturnType<typeof createShortcuts>;
