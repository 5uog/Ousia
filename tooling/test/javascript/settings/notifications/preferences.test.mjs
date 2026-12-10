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

const { createNotificationSettings } = load(join(root, "src/app/startup/settings/notifications.js"));
const { DEFAULT_NOTIFICATIONS, NOTIFICATION_PREFERENCES, isNotificationChange, notificationAllowed } = load(join(root, "src/config/settings/notifications/desktop.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

function localTime(hour, minute) {
  return new Date(2026, 0, 15, hour, minute);
}

test(messages.logText("test.settings.notifications.policy"), () => {
  const enabled = { ...DEFAULT_NOTIFICATIONS, enabled: true };
  const overnight = {
    ...enabled,
    quietHours: { start: "22:00", end: "07:00" }
  };
  const daytime = {
    ...enabled,
    quietHours: { start: "09:00", end: "17:00" }
  };

  assert.equal(notificationAllowed(DEFAULT_NOTIFICATIONS, "completed", localTime(12, 0)), false);
  assert.equal(notificationAllowed(enabled, "completed", localTime(12, 0)), true);
  assert.equal(notificationAllowed({ ...enabled, completed: false }, "completed", localTime(12, 0)), false);
  assert.equal(notificationAllowed({ ...enabled, failed: false }, "failed", localTime(12, 0)), false);
  assert.equal(notificationAllowed(overnight, "failed", localTime(21, 59)), true);
  assert.equal(notificationAllowed(overnight, "failed", localTime(22, 0)), false);
  assert.equal(notificationAllowed(overnight, "failed", localTime(6, 59)), false);
  assert.equal(notificationAllowed(overnight, "failed", localTime(7, 0)), true);
  assert.equal(notificationAllowed(daytime, "completed", localTime(9, 0)), false);
  assert.equal(notificationAllowed(daytime, "completed", localTime(17, 0)), true);
  assert.equal(isNotificationChange({
    expectedRevision: 0,
    value: {
      ...enabled,
      quietHours: { start: "24:00", end: "07:00" }
    }
  }), false);
  assert.equal(isNotificationChange({
    expectedRevision: 0,
    value: {
      ...enabled,
      quietHours: { start: "07:00", end: "07:00" }
    }
  }), false);
  assert.equal(isNotificationChange({
    expectedRevision: 0,
    value: { ...enabled, unexpected: true }
  }), false);
});

test(messages.logText("test.settings.notifications.persistence"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const service = createNotificationSettings(settings, () => false);
    const value = {
      enabled: true,
      completed: false,
      failed: true,
      quietHours: { start: "22:00", end: "07:00" }
    };
    const change = { expectedRevision: 0, value };
    assert.equal(isRequest("notificationChange", { version: CONTRACT_VERSION, input: change }), true);
    assert.equal(isRequest("notificationChange", {
      version: CONTRACT_VERSION,
      input: {
        ...change,
        value: { ...value, enabled: "true" }
      }
    }), false);

    const entries = service.change(change);
    assert.deepEqual(entries.map(({ id }) => id), ["log.notifications.enabled.enabled", "log.notifications.completed.disabled", "log.notifications.quietHours.saved"]);
    assert.equal(service.snapshot().supported, false);

    const restored = createNotificationSettings(settings, () => true).snapshot();
    assert.equal(restored.supported, true);
    assert.deepEqual(restored.value, value);
    assert.throws(() => service.change(change), errorId("error.settings.conflict"));
    assert.deepEqual(service.change({ ...change, expectedRevision: 1 }), []);
    for (const entry of entries) {
      assert.notEqual(translate("en", entry), translate("en", { id: "ui.unknown" }));
      assert.notEqual(translate("ja", entry), translate("ja", { id: "ui.unknown" }));
    }

    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => service.change({
      expectedRevision: 1,
      value: { ...value, enabled: false }
    }), errorId("error.storage.settings"));
    assert.deepEqual(service.snapshot().value, value);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.notifications.migration"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const key = NOTIFICATION_PREFERENCES.key;
    settings.write(key, {
      version: 1,
      revision: 2,
      value: { enabled: true }
    });
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, { enabled: true, completed: true, failed: true, quietHours: null });

    settings.write(key, {
      version: 2,
      revision: 3,
      value: { enabled: true, completed: false }
    });
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, { enabled: true, completed: false, failed: true, quietHours: null });

    settings.write(key, {
      version: 3,
      revision: 4,
      value: { enabled: true, completed: false, failed: false }
    });
    const service = createNotificationSettings(settings, () => true);
    assert.equal(service.snapshot().revision, 4);
    assert.deepEqual(service.snapshot().value, { enabled: true, completed: false, failed: false, quietHours: null });
    const value = {
      ...service.snapshot().value,
      quietHours: { start: "21:00", end: "06:00" }
    };
    service.change({ expectedRevision: 4, value });
    assert.deepEqual(createNotificationSettings(settings, () => true).snapshot().value, value);
  } finally {
    database.close();
  }
});
