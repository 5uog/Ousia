/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { createDesktopSettings, TOPMOST_CONFIRMATION, createWindowTopmost, topmostFixture } from "../../fixtures/settings/desktop.fixture.mjs";

test(messages.logText("test.settings.topmost-delayed"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.delayApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    const pending = preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "pending");
    const result = await pending;
    assert.equal(result.application.status, "applied");
    assert.equal(result.application.effective, true);
    assert.equal(fixture.attempts(), 1);
    assert.deepEqual(failures, []);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-hidden"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    const operations = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    fixture.setVisible(false);
    const result = await preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(result.application.status, "pending");
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    fixture.setVisible(true);
    fixture.setMinimized(true);
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "pending");
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    fixture.setMinimized(false);
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.deepEqual(failures, []);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-superseded"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const first = topmostFixture();
    let fixture = first;
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    first.rejectApplication();
    const old = preferences.applyStored("alwaysOnTop");
    first.acceptApplication();
    const updated = preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    await Promise.all([old, updated]);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    const superseded = preferences.applyStored("alwaysOnTop");
    first.destroy();
    fixture = topmostFixture();
    await preferences.applyStored("alwaysOnTop");
    await superseded;
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.deepEqual(failures, []);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-rejected"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.rejectApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    const rejected = await preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, false);
    assert.equal(failures.length, 1);
    assert.deepEqual(failures.at(0), { key: "alwaysOnTop", error: "error.desktop.apply" });
    fixture.acceptApplication();
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.equal(failures.length, 1);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-retry"), async () => {
  const fixture = topmostFixture();
  fixture.ignoreFirstApplication();
  const topmost = createWindowTopmost(() => fixture.window);
  assert.equal(await topmost.apply(true), true);
  assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
});
