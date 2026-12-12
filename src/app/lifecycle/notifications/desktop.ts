/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Notification } from "electron";
import { NOTIFICATION_CONTENT, NOTIFICATION_SILENT, notificationAllowed } from "../../../config/settings/notifications/desktop";
import type { JobOutcome } from "../../../config/jobs/schemas/contract";
import type { NotificationSnapshot } from "../../../config/settings/notifications/desktop";
import type { Language } from "../../../config/settings/appearance/appearance";
import { translate } from "../../../config/shared/messages/catalog";
import { diagnosticOf } from "../../../config/shared/messages/failure";
import { PRODUCT } from "../../../config/app/paths";

type DeliveryState = Readonly<{
  preferences: NotificationSnapshot;
  language: Language
}>;

export function createDesktopNotifications(read: () => DeliveryState, reveal: (outcome: JobOutcome) => void, failed: (detail: string) => void, prepare: () => boolean, shown?: (outcome: JobOutcome) => void) {
  const active = new Map<string, Notification>();
  const delivered = new Set<string>();

  return {
    send(id: string, outcome: JobOutcome) {
      if (delivered.has(id)) return;

      try {
        const { preferences, language } = read();

        if (!preferences.supported || !notificationAllowed(preferences.value, outcome, new Date())) return;
        if (!prepare()) return;

        const instance = new Notification({ title: PRODUCT.name, body: translate(language, { id: NOTIFICATION_CONTENT[outcome] }), silent: NOTIFICATION_SILENT });
        active.set(id, instance);
        delivered.add(id);

        instance.once("show", () => {
          if (active.get(id) === instance) shown?.(outcome);
        });
        instance.once("click", () => {
          active.delete(id);
          reveal(outcome);
        });
        instance.once("close", () => {
          active.delete(id);
        });
        instance.once("failed", (_event, error) => {
          active.delete(id);
          failed(error);
        });

        instance.show();
      } catch (error) {
        active.delete(id);
        failed(diagnosticOf(error));
      }
    },
    dispose() {
      for (const notification of active.values()) notification.close();

      active.clear();
      delivered.clear();
    }
  };
}
