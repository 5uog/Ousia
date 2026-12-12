/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { preferencesCases as testData } from "../../fixtures/settings/notifications/preferences.fixture.mjs";

const { createNotificationSettings } = load(join(root, "src/app/startup/settings/notifications.js"));
const { DEFAULT_NOTIFICATIONS, NOTIFICATION_PREFERENCES, isNotificationChange, notificationAllowed } = load(join(root, "src/config/settings/notifications/desktop.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

function localTime(hour, minute) {
  return new Date(testData.setup.date, testData.setup.dateSecond, testData.setup.dateThird, hour, minute);
}

test(messages.logText("test.settings.notifications.policy"), () => {
  const samples = testData.notificationsPolicy;
  const enabled = { ...DEFAULT_NOTIFICATIONS, enabled: samples.enabled };
  const overnight = { ...enabled, quietHours: samples.quietHours() };
  const daytime = { ...enabled, quietHours: samples.quietHoursStartEnd() };

  assert.equal(notificationAllowed(DEFAULT_NOTIFICATIONS, samples.notificationAllowedSecond, localTime(samples.localTime, samples.localTimeSecond)), false);
  assert.equal(notificationAllowed(enabled, samples.notificationAllowedSecond, localTime(samples.localTime, samples.localTimeSecond)), true);
  assert.equal(notificationAllowed({ ...enabled, completed: samples.completed }, samples.notificationAllowedSecond, localTime(samples.localTime, samples.localTimeSecond)), false);
  assert.equal(notificationAllowed({ ...enabled, failed: samples.failed }, samples.notificationAllowedSecondFailed, localTime(samples.localTime, samples.localTimeSecond)), false);
  assert.equal(notificationAllowed(overnight, samples.notificationAllowedSecondFailed, localTime(samples.localTimeValue21, samples.localTimeSecondValue59)), true);
  assert.equal(notificationAllowed(overnight, samples.notificationAllowedSecondFailed, localTime(samples.localTimeValue22, samples.localTimeSecond)), false);
  assert.equal(notificationAllowed(overnight, samples.notificationAllowedSecondFailed, localTime(samples.localTimeValue6, samples.localTimeSecondValue59)), false);
  assert.equal(notificationAllowed(overnight, samples.notificationAllowedSecondFailed, localTime(samples.localTimeValue7, samples.localTimeSecond)), true);
  assert.equal(notificationAllowed(daytime, samples.notificationAllowedSecond, localTime(samples.localTimeValue9, samples.localTimeSecond)), false);
  assert.equal(notificationAllowed(daytime, samples.notificationAllowedSecond, localTime(samples.localTimeValue17, samples.localTimeSecond)), true);
  assert.equal(isNotificationChange({
    expectedRevision: samples.expectedRevision,
    value: { ...enabled, quietHours: samples.quietHours2() }
  }), false);
  assert.equal(isNotificationChange({
    expectedRevision: samples.expectedRevision,
    value: { ...enabled, quietHours: samples.quietHours3() }
  }), false);
  assert.equal(isNotificationChange({
    expectedRevision: samples.expectedRevision,
    value: { ...enabled, unexpected: samples.unexpected }
  }), false);
});

test(messages.logText("test.settings.notifications.persistence"), () => {
  const samples = testData.notificationsPersistence;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const service = createNotificationSettings(settings, () => false);
    const value = samples.value();
    const change = { expectedRevision: samples.expectedRevision, value };
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: change }), true);
    assert.equal(isRequest(samples.isRequest, {
      version: CONTRACT_VERSION,
      input: {
        ...change,
        value: { ...value, enabled: samples.enabled }
      }
    }), false);

    const entries = service.change(change);
    assert.deepEqual(entries.map(({ id }) => id), samples.expectedMap());
    assert.equal(service.snapshot().supported, false);

    const restored = createNotificationSettings(settings, () => true).snapshot();
    assert.equal(restored.supported, true);
    assert.deepEqual(restored.value, value);
    assert.throws(() => service.change(change), errorId("error.settings.conflict"));
    assert.deepEqual(service.change({ ...change, expectedRevision: samples.expectedRevisionValue1 }), samples.expectedChange());
    for (const entry of entries) {
      assert.notEqual(translate(samples.translate, entry), translate(samples.translate, samples.translateSecond()));
      assert.notEqual(translate(samples.translateJa, entry), translate(samples.translateJa, samples.translateSecond()));
    }

    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change({
      expectedRevision: samples.expectedRevisionValue1,
      value: { ...value, enabled: samples.enabledDisabled }
    }), errorId("error.storage.settings"));
    assert.deepEqual(service.snapshot().value, value);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.notifications.migration"), () => {
  const samples = testData.notificationsMigration;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const key = NOTIFICATION_PREFERENCES.key;
    settings.write(key, samples.writeSecond());
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, samples.expectedValue());

    settings.write(key, samples.writeSecondVersionRevisionValue());
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, samples.expectedValueEnabledCompletedFailed());

    settings.write(key, samples.writeSecond2());
    const service = createNotificationSettings(settings, () => true);
    assert.equal(service.snapshot().revision, samples.expectedRevision);
    assert.deepEqual(service.snapshot().value, samples.expectedValue2());
    const value = { ...service.snapshot().value, quietHours: samples.quietHours() };
    service.change({ expectedRevision: samples.expectedRevisionValue4, value });
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, value);
  } finally {
    database.close();
  }
});
