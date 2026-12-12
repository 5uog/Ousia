/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createDesktopSettings } from "../../fixtures/settings/desktop.fixture.mjs";
import { startupCases as testData } from "../../fixtures/settings/navigation/startup.fixture.mjs";

test(messages.logText("test.settings.initial-navigation"), async () => {
  const samples = testData.settingsInitialNavigation;
  const { initialNavigation, NAVIGATION_DESTINATIONS, isNavigationDestination } = load(join(root, "src/config/ui/navigation/navigation-pages.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    for (const { id, intent } of NAVIGATION_DESTINATIONS) {
      const state = initialNavigation(id);
      assert.equal(isNavigationDestination(id), true);
      assert.equal(state.page, typeof intent === "string" ? intent : intent.page);
    }
    assert.equal(isNavigationDestination(samples.isNavigationDestination), false);
    const updated = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    assert.equal(application.snapshot().settingsCategory, samples.expectedSettingsCategory);
    assert.throws(() => application.confirmStartupNavigation(samples.confirmStartupNavigation()), errorId("error.desktop.apply"));
    application.confirmStartupNavigation(samples.confirmStartupNavigationPageCategory());
    assert.equal(preferences.snapshot().startupPage.application.status, samples.expectedStatus);
    assert.equal(preferences.snapshot().startupPage.record.revision, updated.record.revision);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.input() }), true);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.restore-navigation"), async () => {
  const samples = testData.settingsRestoreNavigation;
  const { NAVIGATION_STATE_STORAGE } = load(join(root, "src/config/settings/desktop/navigation-state.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    await preferences.update({ key: samples.keyRestorePage, expectedRevision: INITIAL_SETTING_REVISION, value: samples.valueEnabled });
    for (const page of samples.pageCases()) {
      const state = /** @type {const} */ ({ page, category: samples.category });
      settings.writeTyped(NAVIGATION_STATE_STORAGE, state);
      const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
      assert.equal(application.snapshot().page, page);
      assert.equal(application.snapshot().settingsCategory, state.category);
      application.confirmStartupNavigation(state);
      assert.equal(preferences.snapshot().restorePage.application.effective, true);
    }
    settings.write(NAVIGATION_STATE_STORAGE.key, samples.obsoleteStoredPage());
    assert.equal(settings.readTyped(NAVIGATION_STATE_STORAGE), null);
    const fallback = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
    assert.equal(fallback.snapshot().page, samples.expectedPage);
  } finally {
    database.close();
  }
});
