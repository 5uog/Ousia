/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { createDesktopSettings, TOPMOST_CONFIRMATION, createWindowTopmost, topmostFixture } from "../../fixtures/settings/desktop.fixture.mjs";
import { topmostCases as testData } from "../../fixtures/settings/window/topmost.fixture.mjs";

test(messages.logText("test.settings.topmost-delayed"), async () => {
  const samples = testData.settingsTopmostDelayed;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.delayApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect(samples.connect, topmost.apply, topmost.read);
    const pending = preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, samples.expectedStatus);
    const result = await pending;
    assert.equal(result.application.status, samples.expectedStatusApplied);
    assert.equal(result.application.effective, true);
    assert.equal(fixture.attempts(), 1);
    assert.deepEqual(failures, samples.expectedFailures());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-hidden"), async () => {
  const samples = testData.settingsTopmostHidden;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    const operations = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.connect(samples.connect, topmost.apply, topmost.read);
    fixture.setVisible(samples.setVisible);
    const result = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    assert.equal(result.application.status, samples.expectedStatus);
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedMap());

    fixture.setVisible(samples.setVisibleEnabled);
    fixture.setMinimized(samples.setMinimized);
    await preferences.applyStored(samples.applyStored);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, samples.expectedStatus);
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedMap());

    fixture.setMinimized(samples.setMinimizedDisabled);
    await preferences.applyStored(samples.applyStored);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, samples.expectedStatusApplied);
    assert.deepEqual(failures, samples.expectedFailures());
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedSavedAndAppliedLogs());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-superseded"), async () => {
  const samples = testData.settingsTopmostSuperseded;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const first = topmostFixture();
    let fixture = first;
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect(samples.connect, topmost.apply, topmost.read);
    first.rejectApplication();
    const old = preferences.applyStored(samples.applyStored);
    first.acceptApplication();
    const updated = preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    await Promise.all([old, updated]);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    const superseded = preferences.applyStored(samples.applyStored);
    first.destroy();
    fixture = topmostFixture();
    await preferences.applyStored(samples.applyStored);
    await superseded;
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, samples.expectedStatus);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.deepEqual(failures, samples.expectedFailures());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-rejected"), async () => {
  const samples = testData.settingsTopmostRejected;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.rejectApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect(samples.connect, topmost.apply, topmost.read);
    const rejected = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
    assert.equal(rejected.application.status, samples.expectedStatus);
    assert.equal(rejected.application.effective, false);
    assert.equal(failures.length, 1);
    assert.deepEqual(failures.at(samples.at), samples.expectedAt());
    fixture.acceptApplication();
    await preferences.applyStored(samples.applyStored);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, samples.expectedStatusApplied);
    assert.equal(failures.length, 1);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-retry"), async () => {
  const samples = testData.settingsTopmostRetry;
  const fixture = topmostFixture();
  fixture.ignoreFirstApplication();
  const topmost = createWindowTopmost(() => fixture.window);
  assert.equal(await topmost.apply(samples.apply), true);
  assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
});
