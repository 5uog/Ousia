/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { badgeCases as testData } from "../../fixtures/settings/notifications/badge.fixture.mjs";

const { createBadgeSettings } = load(join(root, "src/app/startup/settings/badge.js"));
const { BADGE_PREFERENCES, DEFAULT_BADGE, isBadgeChange } = load(join(root, "src/config/settings/notifications/badge.js"));
const { LOG_LIMIT } = load(join(root, "src/config/event-stream/logging.js"));

test(messages.logText("test.settings.notifications.badge"), () => {
  const samples = testData.notificationsBadge;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const badge = createBadgeSettings(settings);
    const application = createApplication(fixtureVersion, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, badge);

    application.navigate(samples.navigate);
    application.log(samples.log());
    application.log(samples.logId(), samples.logSecond);
    assert.equal(application.snapshot().unread, samples.expectedUnread);

    /** @type {import("../../../../../src/config/settings/notifications/badge.js").BadgeChange} */
    const hidden = samples.hidden();
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: hidden }), true);
    application.changeBadge(hidden);
    assert.equal(application.snapshot().unread, 0);

    application.log(samples.logId(), samples.logSecond, samples.logThird);
    application.log(samples.logId(), samples.logSecondError, samples.logThirdSecondDiagnostic);
    assert.equal(application.snapshot().logs.at(samples.at).count, samples.expectedCount);
    assert.equal(application.snapshot().unread, 0);

    application.changeBadge(samples.changeBadge());
    assert.equal(application.snapshot().unread, 1);
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, samples.expectedValue());

    assert.equal(isBadgeChange(samples.isBadgeChange()), false);
    assert.throws(() => application.changeBadge({ expectedRevision: samples.expectedRevision, value: DEFAULT_BADGE }), errorId("error.settings.conflict"));

    application.navigate(samples.navigateLogs);
    application.setVisible(samples.setVisible);
    assert.equal(application.snapshot().unread, 0);

    application.log(samples.logId(), samples.logSecondError);
    assert.equal(application.snapshot().unread, 0);

    application.changeBadge({ expectedRevision: samples.expectedRevisionValue2, value: DEFAULT_BADGE });
    application.navigate(samples.navigate);

    for (let index = 0; index <= LOG_LIMIT; index += 1) {
      application.log({ id: index % 2 ? samples.id : samples.idLogJobCompleted });
    }

    assert.equal(application.snapshot().logs.length, LOG_LIMIT);
    assert.equal(application.snapshot().unread, LOG_LIMIT);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.notifications.badge.migration"), () => {
  const samples = testData.badgeMigration;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    settings.write(BADGE_PREFERENCES.key, samples.writeSecond());

    const service = createBadgeSettings(settings);
    assert.equal(service.snapshot().revision, samples.expectedRevision);
    assert.deepEqual(service.snapshot().value, samples.expectedValue());

    service.change(samples.change());
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, samples.expectedValueVisibleLevels());
  } finally {
    database.close();
  }
});
