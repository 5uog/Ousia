/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createDesktopSettings } from "../../fixtures/settings/desktop.fixture.mjs";

test(messages.logText("test.settings.initial-navigation"), async () => {
  const { initialNavigation, NAVIGATION_DESTINATIONS, isNavigationDestination } = load(join(root, "src/config/ui/navigation/navigation-pages.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    for (const { id, intent } of NAVIGATION_DESTINATIONS) {
      const state = initialNavigation(id);
      assert.equal(isNavigationDestination(id), true);
      assert.equal(state.page, typeof intent === "string" ? intent : intent.page);
    }
    assert.equal(isNavigationDestination("unregistered"), false);
    const updated = await preferences.update({ key: "startupPage", expectedRevision: INITIAL_SETTING_REVISION, value: "settings:theme" });
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    assert.equal(application.snapshot().settingsCategory, "theme");
    assert.throws(() => application.confirmStartupNavigation({ page: "jobs", category: "general" }), errorId("error.desktop.apply"));
    application.confirmStartupNavigation({ page: "settings", category: "theme" });
    assert.equal(preferences.snapshot().startupPage.application.status, "applied");
    assert.equal(preferences.snapshot().startupPage.record.revision, updated.record.revision);
    assert.equal(isRequest("ready", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: "theme" }
    }), true);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.restore-navigation"), async () => {
  const { NAVIGATION_STATE_STORAGE } = load(join(root, "src/config/settings/desktop/navigation-state.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    await preferences.update({ key: "startupPage", expectedRevision: INITIAL_SETTING_REVISION, value: "jobs" });
    await preferences.update({ key: "restorePage", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    for (const page of /** @type {const} */ (["jobs", "logs", "settings"])) {
      const state = /** @type {const} */ ({ page, category: "theme" });
      settings.writeTyped(NAVIGATION_STATE_STORAGE, state);
      const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
      assert.equal(application.snapshot().page, page);
      assert.equal(application.snapshot().settingsCategory, state.category);
      application.confirmStartupNavigation(state);
      assert.equal(preferences.snapshot().restorePage.application.effective, true);
    }
    settings.write(NAVIGATION_STATE_STORAGE.key, { page: "obsolete", category: "theme" });
    assert.equal(settings.readTyped(NAVIGATION_STATE_STORAGE), null);
    const fallback = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
    assert.equal(fallback.snapshot().page, "jobs");
  } finally {
    database.close();
  }
});
