/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createDesktopSettings, createWindowSizeLock } from "../../fixtures/settings/desktop.fixture.mjs";
import { sizeLockCases as testData } from "../../fixtures/settings/window/size-lock.fixture.mjs";

test(messages.logText("test.settings.size-lock"), async () => {
  const samples = testData.settingsSizeLock;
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
    preferences.connect(samples.connect, lock.apply, lock.read);
    const pending = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    assert.equal(pending.application.status, samples.expectedStatus);
    assert.equal(resizable, true);
    maximized = false;
    await preferences.applyStored(samples.applyStored);
    assert.equal(resizable, false);
    assert.equal(preferences.snapshot().sizeLocked.application.effective, true);

    fullscreen = true;
    assert.equal(lock.apply(samples.apply), undefined);
    fullscreen = false;
    minimized = true;
    assert.equal(lock.apply(samples.apply), undefined);
    minimized = false;
    accept = false;
    const rejected = await preferences.update({ key: samples.key, expectedRevision: pending.record.revision, value: samples.valueDisabled });
    assert.equal(rejected.application.status, samples.expectedStatusFailed);
    assert.equal(rejected.application.effective, true);
    assert.deepEqual(failures, samples.expectedFailures());
    assert.equal(createDesktopSettings(createSettings(database)).get(samples.get), false);
    accept = true;
    await preferences.applyStored(samples.applyStored);
    assert.equal(resizable, true);
    assert.equal(preferences.snapshot().sizeLocked.application.status, samples.expectedStatusApplied);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});
