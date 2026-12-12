/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EventEmitter } from "node:events";

/** @param {typeof import("../fixtures/settings/notifications/delivery.fixture.mjs").deliveryCases.notificationsDelivery} samples */
export function createNotificationMock(samples) {
  const instances = [];

  class MockNotification extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.shown = samples.initiallyShown;
      instances.push(this);
    }

    show() {
      this.shown = samples.shown;
    }

    close() {
      this.emit("close");
    }
  }

  return { Notification: MockNotification, instances };
}
