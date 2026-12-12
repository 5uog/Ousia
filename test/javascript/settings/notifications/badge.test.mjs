/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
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

    application.navigate(samples.jobsPage);
    application.log(samples.startupMessage());
    application.log(samples.failedJobMessage(), samples.warningLevel);
    assert.equal(application.snapshot().unread, samples.initialUnread);

    const hidden = samples.hideErrors();
    assert.equal(isRequest(samples.requestId, { version: CONTRACT_VERSION, input: hidden }), true);
    application.changeBadge(hidden);
    assert.equal(application.snapshot().unread, samples.unreadWhileHidden);

    application.log(samples.failedJobMessage(), samples.warningLevel, samples.firstDiagnostic);
    application.log(samples.failedJobMessage(), samples.errorLevel, samples.secondDiagnostic);
    assert.equal(application.snapshot().logs.at(samples.latestLogIndex).count, samples.aggregatedCount);
    assert.equal(application.snapshot().unread, samples.unreadWhileHidden);

    application.changeBadge(samples.showErrors());
    assert.equal(application.snapshot().unread, samples.unreadAfterShowingErrors);
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, samples.persistedErrorPreferences());

    assert.equal(isBadgeChange(samples.duplicateLevels()), false);
    assert.throws(() => application.changeBadge({ expectedRevision: samples.staleRevision, value: DEFAULT_BADGE }), errorId("error.settings.conflict"));

    application.navigate(samples.logsPage);
    application.setVisible(samples.windowVisible);
    assert.equal(application.snapshot().unread, samples.unreadWhileReading);

    application.log(samples.failedJobMessage(), samples.errorLevel);
    assert.equal(application.snapshot().unread, samples.unreadWhileReading);

    application.changeBadge({ expectedRevision: samples.currentRevision, value: DEFAULT_BADGE });
    application.navigate(samples.jobsPage);

    for (let index = 0; index <= LOG_LIMIT; index += 1) {
      application.log({ id: index % 2 ? samples.startupLogId : samples.completedJobLogId });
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
    settings.write(BADGE_PREFERENCES.key, samples.legacyRecord());

    const service = createBadgeSettings(settings);
    assert.equal(service.snapshot().revision, samples.migratedRevision);
    assert.deepEqual(service.snapshot().value, samples.migratedPreferences());

    service.change(samples.changeToErrors());
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, samples.persistedPreferences());
  } finally {
    database.close();
  }
});
