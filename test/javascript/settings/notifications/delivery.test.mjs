/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { deliveryCases as testData } from "../../fixtures/settings/notifications/delivery.fixture.mjs";
import { createNotificationMock } from "../../mocks/desktop-notification.mock.mjs";

const { DEFAULT_NOTIFICATIONS } = load(join(root, "src/config/settings/notifications/desktop.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

test(messages.logText("test.settings.notifications.delivery"), () => {
  const samples = testData.notificationsDelivery;
  const { Notification, instances } = createNotificationMock(samples);
  const { createDesktopNotifications } = injected("src/app/lifecycle/notifications/desktop.js", {
    electron: { Notification }
  });
  let supported = false;
  let value = { ...DEFAULT_NOTIFICATIONS, enabled: samples.notificationsEnabled };
  let revealed = 0;
  const failures = [];
  let preparations = 0;
  const sounded = [];
  const service = createDesktopNotifications(() => ({
    preferences: { value, supported },
    language: samples.notificationLanguage
  }), () => {
    revealed += 1;
  }, (detail) => failures.push(detail), () => {
    preparations += 1;
    return true;
  }, (outcome) => sounded.push(outcome));
  service.send(samples.firstJobId, samples.completedOutcome);
  assert.equal(instances.length, samples.expectedUnsupportedNotifications);
  assert.equal(preparations, samples.expectedUnsupportedPreparations);
  supported = true;
  service.send(samples.firstJobId, samples.completedOutcome);
  assert.equal(instances.length, samples.expectedDeduplicatedNotifications);
  service.send(samples.firstJobId, samples.completedOutcome);
  assert.equal(instances.length, samples.expectedDeduplicatedNotifications);
  assert.equal(instances[0].shown, true);
  assert.equal(instances[0].options.silent, true);
  assert.equal(instances[0].options.body, translate(samples.expectedMessageLanguage, samples.completedMessage()));
  instances[0].emit("show");
  instances[0].emit("show");
  assert.deepEqual(sounded, samples.expectedCompletedSounds());
  instances[0].emit("click");
  assert.equal(revealed, samples.expectedRevealCount);
  instances[0].emit("close");
  service.send(samples.firstJobId, samples.completedOutcome);
  assert.equal(instances.length, samples.expectedDeduplicatedNotifications);
  service.send(samples.secondJobId, samples.failedOutcome);
  instances[1].emit("failed", samples.failedEvent(), samples.deliveryFailureDetail);
  assert.deepEqual(failures, samples.expectedFailureDetails());
  instances[1].emit("show");
  assert.deepEqual(sounded, samples.expectedCompletedSounds());
  service.send(samples.secondJobId, samples.failedOutcome);
  assert.equal(instances.length, samples.expectedDeliveredCount);
  value = { ...value, enabled: samples.notificationsDisabled };
  service.send(samples.thirdJobId, samples.failedOutcome);
  assert.equal(instances.length, samples.expectedDeliveredCount);
  assert.equal(preparations, samples.expectedPreparations);

  service.dispose();
});
