/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY, SEARCH_TARGETS, isNavigationIntent, settingsMenuPlacement, settingsMenuEndPadding, projectStyleProperty, projectPixelLength, projectAttribute, POPUP_LAYOUT, expectedCategories, invalidCategory } from "../../fixtures/settings/navigation.fixture.mjs";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } from "../../fixtures/settings/desktop.fixture.mjs";
import { RENDERER_OPERATION, CONTRACT_VERSION, IPC, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { translate, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.hierarchy"), () => {
  assert.deepEqual(SETTINGS_CATEGORIES.map(({ id }) => id), expectedCategories);
  assert.equal(DEFAULT_SETTINGS_CATEGORY, expectedCategories[0]);

  for (const category of SETTINGS_CATEGORIES) {
    assert.equal(new Set(category.sections.map(({ id }) => id)).size, category.sections.length);
    assert.ok(isNavigationIntent({ page: "settings", category: category.id }));
    assert.ok(isNavigationIntent({ page: "settings", category: category.id, observed: true }));
    assert.ok(isRequest("navigate", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: category.id, observed: true }
    }));
    assert.ok(isRequest("navigate", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: category.id }
    }));
    for (const language of LANGUAGES) {
      assert.notEqual(translate(language, { id: category.label }), translate(language, { id: "ui.unknown" }));
      for (const section of category.sections) assert.notEqual(translate(language, { id: section.label }), translate(language, { id: "ui.unknown" }));
    }
  }

  assert.equal(isNavigationIntent({ page: "settings", category: invalidCategory }), false);
  assert.equal(isNavigationIntent({ page: "jobs", category: DEFAULT_SETTINGS_CATEGORY }), false);
  assert.equal(isNavigationIntent({ page: "jobs", category: DEFAULT_SETTINGS_CATEGORY, observed: true }), false);
  assert.equal(isNavigationIntent({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, observed: false }), false);
  assert.equal(isNavigationIntent({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, target: "unknown" }), false);
  assert.equal(Object.hasOwn(IPC, "settingsMenu"), false);
  for (const action of Object.values(RENDERER_OPERATION)) {
    assert.equal(isRequest("reportRendererOperation", { version: CONTRACT_VERSION, input: action }), true);
  }
  for (const input of [
    null,
    "arbitrary",
    { id: "log.started" },
    { level: "error" }
  ]) {
    assert.equal(isRequest("reportRendererOperation", { version: CONTRACT_VERSION, input }), false);
  }
  assert.equal(isRequest("navigate", {
    version: CONTRACT_VERSION,
    input: { x: 0, y: 0 }
  }), false);
  assert.equal(isRequest("navigate", {
    version: CONTRACT_VERSION,
    input: { page: "settings", category: invalidCategory }
  }), false);
  const expectedSearch = ["jobs", "general", "theme", "window", "splash", "splash", "splash", "application-icon", "storage", "general", "logs"];
  assert.deepEqual(SEARCH_TARGETS.slice(0, expectedSearch.length).map((target) => target.category ?? target.page), expectedSearch);
  for (const key of DESKTOP_SETTING_IDS) assert.ok(SEARCH_TARGETS.some((target) => target.target === desktopSettingTarget(key) && "category" in target && target.category === DESKTOP_SETTINGS[key].location.category));
});

test(messages.logText("test.settings.menu-placement"), () => {
  const { margin, gap } = POPUP_LAYOUT;
  const viewport = { width: 800, height: 600 };
  const menu = { width: 200, height: 400 };
  const anchor = { left: 260, right: 280, top: 100, bottom: 138 };
  assert.deepEqual(settingsMenuPlacement(anchor, viewport, menu), { left: 80, top: 138 + gap, maxHeight: 600 - 138 - margin - gap });

  const low = { left: 20, right: 40, top: 530, bottom: 568 };
  assert.deepEqual(settingsMenuPlacement(low, viewport, menu), { left: margin, top: 530 - gap - 400, maxHeight: 530 - margin - gap });

  const short = { width: 800, height: 300 };
  const clipped = settingsMenuPlacement(anchor, short, menu);
  assert.ok(clipped);
  assert.equal(clipped.top + clipped.maxHeight, short.height - margin);
  assert.equal(settingsMenuPlacement({ ...anchor, top: 600, bottom: 638 }, viewport, menu), null);
});

test(messages.logText("test.settings.menu-insets"), () => {
  assert.equal(settingsMenuEndPadding(1, 1, 5, 7), 0);
  assert.equal(settingsMenuEndPadding(2, 2, 12, 8), 4);
  assert.equal(settingsMenuEndPadding(2, 1, 5, 5), null);
  assert.equal(settingsMenuEndPadding(2, 1, 5, 5.001), null);
  assert.equal(settingsMenuEndPadding(2, 0, 5, 4), null);
  assert.equal(settingsMenuEndPadding(Number.NaN, 1, 5, 4), null);
});

test(messages.logText("test.settings.style-projection"), () => {
  const properties = new Map();
  const writes = [];
  const style = {
    getPropertyValue: (property) => properties.get(property) ?? "",
    setProperty(property, value) {
      writes.push([property, value]);
      properties.set(property, value);
    },
    removeProperty(property) {
      writes.push([property, null]);
      properties.delete(property);
      return "";
    }
  };
  const property = "--test-length";
  projectPixelLength(style, property, 20);
  projectPixelLength(style, property, 20);
  projectPixelLength(style, property, 21.5);
  projectStyleProperty(style, property, "21.5px");
  projectStyleProperty(style, property, null);
  projectStyleProperty(style, property, null);
  assert.deepEqual(writes, [
    [property, "20px"],
    [property, "21.5px"],
    [property, null]
  ]);

  const attributes = new Map();
  const mutations = [];
  const element = {
    getAttribute: (name) => attributes.get(name) ?? null,
    setAttribute(name, value) {
      attributes.set(name, value);
      mutations.push([name, value]);
    },
    removeAttribute(name) {
      attributes.delete(name);
      mutations.push([name, null]);
    }
  };
  const attribute = "data-density";
  projectAttribute(element, attribute, "compact");
  projectAttribute(element, attribute, "compact");
  projectAttribute(element, attribute, null);
  projectAttribute(element, attribute, null);
  assert.deepEqual(mutations, [
    [attribute, "compact"],
    [attribute, null]
  ]);
});

test(messages.logText("test.settings.navigation"), () => {
  const application = createApplication(fixtureVersion);
  application.setVisible(true);
  application.log({ id: "log.started" });
  const before = application.snapshot();
  assert.equal(before.unread, 1);

  for (const category of SETTINGS_CATEGORIES) {
    const previous = application.snapshot();
    const next = application.navigate({ page: "settings", category: category.id });
    assert.equal(next.page, "settings");
    assert.equal(next.settingsCategory, category.id);
    const changed = previous.settingsCategory !== category.id;
    assert.equal(next.revision, previous.revision + Number(changed));
    assert.deepEqual(next.logs, previous.logs);
    assert.equal(next.logRevision, previous.logRevision);
    assert.equal(next.unread, previous.unread);
  }
  const selected = application.snapshot();
  assert.throws(() => application.navigate(/** @type {never} */ ({ page: "settings", category: invalidCategory })), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), selected);
  assert.equal(application.navigate("jobs").settingsCategory, selected.settingsCategory);
  const away = application.snapshot();
  assert.deepEqual(application.navigate({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, observed: true }), away);
  assert.equal(application.navigate("settings").settingsCategory, selected.settingsCategory);

  const observed = application.navigate({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, observed: true });
  assert.equal(observed.settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.deepEqual(observed.logs, selected.logs);
  assert.equal(observed.unread, selected.unread);
  assert.deepEqual(application.navigate({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, observed: true }), observed);
  assert.equal(application.navigate("jobs").settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.equal(application.navigate("settings").settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.equal(application.navigate("logs").unread, 0);
  for (const category of SETTINGS_CATEGORIES) {
    const read = application.snapshot();
    assert.equal(application.navigate({ page: "settings", category: category.id }).unread, 0);
    assert.equal(application.navigate("jobs").unread, 0);
    const returned = application.navigate("logs");
    assert.equal(returned.unread, 0);
    assert.equal(returned.logRevision, read.logRevision);
    assert.deepEqual(returned.logs, read.logs);
  }

  application.setVisible(false);
  application.log({ id: "log.started" });
  assert.equal(application.snapshot().unread, 1);
  application.setVisible(true);
  assert.equal(application.snapshot().unread, 0);
});
