/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load, injected } from "../../fixtures/settings/runtime.fixture.mjs";
import { EventEmitter } from "node:events";

const { DEFAULT_NOTIFICATIONS } = load(join(root, "src/config/settings/notifications/desktop.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

test(messages.logText("test.settings.notifications.delivery"), () => {
  const instances = [];

  class MockNotification extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.shown = false;
      instances.push(this);
    }

    show() {
      this.shown = true;
    }

    close() {
      this.emit("close");
    }
  }

  const { createDesktopNotifications } = injected("src/app/lifecycle/notifications/desktop.js", {
    electron: { Notification: MockNotification }
  });
  let supported = false;
  let value = { ...DEFAULT_NOTIFICATIONS, enabled: true };
  let revealed = 0;
  const failures = [];
  let preparations = 0;
  const sounded = [];
  const service = createDesktopNotifications(() => ({
    preferences: { value, supported },
    language: "en"
  }), () => {
    revealed += 1;
  }, (detail) => failures.push(detail), () => {
    preparations += 1;
    return true;
  }, (outcome) => sounded.push(outcome));
  service.send("first-job", "completed");
  assert.equal(instances.length, 0);
  assert.equal(preparations, 0);
  supported = true;
  service.send("first-job", "completed");
  assert.equal(instances.length, 1);
  service.send("first-job", "completed");
  assert.equal(instances.length, 1);
  assert.equal(instances[0].shown, true);
  assert.equal(instances[0].options.silent, true);
  assert.equal(instances[0].options.body, translate("en", { id: "ui.notifications.job.completed" }));
  instances[0].emit("show");
  instances[0].emit("show");
  assert.deepEqual(sounded, ["completed"]);
  instances[0].emit("click");
  assert.equal(revealed, 1);
  instances[0].emit("close");
  service.send("first-job", "completed");
  assert.equal(instances.length, 1);
  service.send("second-job", "failed");
  instances[1].emit("failed", {}, "fixture failure");
  assert.deepEqual(failures, ["fixture failure"]);
  instances[1].emit("show");
  assert.deepEqual(sounded, ["completed"]);
  service.send("second-job", "failed");
  assert.equal(instances.length, 2);
  value = { ...value, enabled: false };
  service.send("third-job", "failed");
  assert.equal(instances.length, 2);
  assert.equal(preparations, 2);

  service.dispose();
});
