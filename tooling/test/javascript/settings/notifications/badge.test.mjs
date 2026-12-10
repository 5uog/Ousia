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

const { createBadgeSettings } = load(join(root, "src/app/startup/settings/badge.js"));
const { BADGE_PREFERENCES, DEFAULT_BADGE, isBadgeChange } = load(join(root, "src/config/settings/notifications/badge.js"));
const { LOG_LIMIT } = load(join(root, "src/config/event-stream/logging.js"));

test(messages.logText("test.settings.notifications.badge"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const badge = createBadgeSettings(settings);
    const application = createApplication(fixtureVersion, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, badge);

    application.navigate("jobs");
    application.log({ id: "log.started" });
    application.log({ id: "log.job.failed" }, "warning");
    assert.equal(application.snapshot().unread, 2);

    /** @type {import("../../../../../src/config/settings/notifications/badge.js").BadgeChange} */
    const hidden = {
      expectedRevision: 0,
      value: {
        visible: false,
        levels: ["error"]
      }
    };
    assert.equal(isRequest("badgeChange", { version: CONTRACT_VERSION, input: hidden }), true);
    application.changeBadge(hidden);
    assert.equal(application.snapshot().unread, 0);

    application.log({ id: "log.job.failed" }, "warning", "first diagnostic");
    application.log({ id: "log.job.failed" }, "error", "second diagnostic");
    assert.equal(application.snapshot().logs.at(-1).count, 2);
    assert.equal(application.snapshot().unread, 0);

    application.changeBadge({
      expectedRevision: 1,
      value: {
        visible: true,
        levels: ["error"]
      }
    });
    assert.equal(application.snapshot().unread, 1);
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, {
      visible: true,
      levels: ["error"]
    });

    assert.equal(isBadgeChange({
      expectedRevision: 2,
      value: {
        visible: true,
        levels: ["error", "error"]
      }
    }), false);
    assert.throws(() => application.changeBadge({ expectedRevision: 1, value: DEFAULT_BADGE }), errorId("error.settings.conflict"));

    application.navigate("logs");
    application.setVisible(true);
    assert.equal(application.snapshot().unread, 0);

    application.log({ id: "log.job.failed" }, "error");
    assert.equal(application.snapshot().unread, 0);

    application.changeBadge({ expectedRevision: 2, value: DEFAULT_BADGE });
    application.navigate("jobs");

    for (let index = 0; index <= LOG_LIMIT; index += 1) {
      application.log({ id: index % 2 ? "log.started" : "log.job.completed" });
    }

    assert.equal(application.snapshot().logs.length, LOG_LIMIT);
    assert.equal(application.snapshot().unread, LOG_LIMIT);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.notifications.badge.migration"), () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    settings.write(BADGE_PREFERENCES.key, {
      version: 1,
      revision: 8,
      value: { visible: false }
    });

    const service = createBadgeSettings(settings);
    assert.equal(service.snapshot().revision, 8);
    assert.deepEqual(service.snapshot().value, {
      visible: false,
      levels: ["info", "warning", "error"]
    });

    service.change({
      expectedRevision: 8,
      value: {
        visible: true,
        levels: ["error"]
      }
    });
    assert.deepEqual(createBadgeSettings(settings).snapshot().value, {
      visible: true,
      levels: ["error"]
    });
  } finally {
    database.close();
  }
});
