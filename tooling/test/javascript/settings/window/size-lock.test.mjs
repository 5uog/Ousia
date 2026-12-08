/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { assertNaturalLog } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createDesktopSettings, createWindowSizeLock } from "../../fixtures/settings/desktop.fixture.mjs";

test(messages.logText("test.settings.size-lock"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    const failures = [];
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    let resizable = true;
    let maximized = true;
    let fullscreen = false;
    let minimized = false;
    let accept = true;
    const window = {
      isDestroyed: () => false,
      isMaximized: () => maximized,
      isMinimized: () => minimized,
      isFullScreen: () => fullscreen,
      isResizable: () => resizable,
      setResizable: (value) => {
        if (accept) resizable = value;
      }
    };
    const lock = createWindowSizeLock(() => window);
    preferences.connect("sizeLocked", lock.apply, lock.read);
    const pending = await preferences.update({ key: "sizeLocked", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(pending.application.status, "pending");
    assert.equal(resizable, true);
    maximized = false;
    await preferences.applyStored("sizeLocked");
    assert.equal(resizable, false);
    assert.equal(preferences.snapshot().sizeLocked.application.effective, true);

    fullscreen = true;
    assert.equal(lock.apply(false), undefined);
    fullscreen = false;
    minimized = true;
    assert.equal(lock.apply(false), undefined);
    minimized = false;
    accept = false;
    const rejected = await preferences.update({ key: "sizeLocked", expectedRevision: pending.record.revision, value: false });
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, true);
    assert.deepEqual(failures, [
      { key: "sizeLocked", error: "error.desktop.apply" }
    ]);
    assert.equal(createDesktopSettings(createSettings(database)).get("sizeLocked"), false);
    accept = true;
    await preferences.applyStored("sizeLocked");
    assert.equal(resizable, true);
    assert.equal(preferences.snapshot().sizeLocked.application.status, "applied");
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});
