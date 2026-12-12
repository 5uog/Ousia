/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY, SEARCH_TARGETS, isNavigationIntent, settingsMenuPlacement, settingsMenuEndPadding, projectStyleProperty, projectPixelLength, projectAttribute, POPUP_LAYOUT, expectedCategories, invalidCategory } from "../../fixtures/settings/navigation.fixture.mjs";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } from "../../fixtures/settings/desktop.fixture.mjs";
import { RENDERER_OPERATION, RENDERER_OPERATIONS, CONTRACT_VERSION, IPC, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { translate, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { hierarchyCases as testData } from "../../fixtures/settings/navigation/hierarchy.fixture.mjs";

test(messages.logText("test.settings.hierarchy"), () => {
  const samples = testData.settingsHierarchy;
  assert.deepEqual(SETTINGS_CATEGORIES.map(({ id }) => id), expectedCategories);
  assert.equal(DEFAULT_SETTINGS_CATEGORY, expectedCategories[0]);

  for (const category of SETTINGS_CATEGORIES) {
    assert.equal(new Set(category.sections.map(({ id }) => id)).size, category.sections.length);
    assert.ok(isNavigationIntent({ page: samples.page, category: category.id }));
    assert.ok(isNavigationIntent({ page: samples.page, category: category.id, observed: samples.observed }));
    assert.ok(isRequest(samples.isRequest, {
      version: CONTRACT_VERSION,
      input: { page: samples.page, category: category.id, observed: samples.observed }
    }));
    assert.ok(isRequest(samples.isRequest, {
      version: CONTRACT_VERSION,
      input: { page: samples.page, category: category.id }
    }));
    for (const language of LANGUAGES) {
      assert.notEqual(translate(language, { id: category.label }), translate(language, samples.translateSecond()));
      for (const section of category.sections) assert.notEqual(translate(language, { id: section.label }), translate(language, samples.translateSecond()));
    }
  }

  assert.equal(isNavigationIntent({ page: samples.page, category: invalidCategory }), false);
  assert.equal(isNavigationIntent({ page: samples.pageJobs, category: DEFAULT_SETTINGS_CATEGORY }), false);
  assert.equal(isNavigationIntent({ page: samples.pageJobs, category: DEFAULT_SETTINGS_CATEGORY, observed: samples.observed }), false);
  assert.equal(isNavigationIntent({ page: samples.page, category: DEFAULT_SETTINGS_CATEGORY, observed: samples.observedDisabled }), false);
  assert.equal(isNavigationIntent({ page: samples.page, category: DEFAULT_SETTINGS_CATEGORY, target: samples.target }), false);
  assert.equal(Object.hasOwn(IPC, samples.hasOwnSecond), false);
  assert.deepEqual(Object.keys(RENDERER_OPERATIONS).sort(), Object.values(RENDERER_OPERATION).sort());
  for (const action of Object.values(RENDERER_OPERATION)) {
    assert.equal(isRequest(samples.isRequestReportRendererOperation, { version: CONTRACT_VERSION, input: action }), true);
  }
  for (const input of samples.inputCases()) {
    assert.equal(isRequest(samples.isRequestReportRendererOperation, { version: CONTRACT_VERSION, input }), false);
  }
  assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.input() }), false);
  assert.equal(isRequest(samples.isRequest, {
    version: CONTRACT_VERSION,
    input: { page: samples.page, category: invalidCategory }
  }), false);
  const expectedSearch = samples.expectedSearch();
  assert.deepEqual(SEARCH_TARGETS.slice(samples.slice, expectedSearch.length).map((target) => target.category ?? target.page), expectedSearch);
  for (const key of DESKTOP_SETTING_IDS) assert.ok(SEARCH_TARGETS.some((target) => target.target === desktopSettingTarget(key) && "category" in target && target.category === DESKTOP_SETTINGS[key].location.category));
});

test(messages.logText("test.settings.menu-placement"), () => {
  const samples = testData.settingsMenuPlacement;
  const { margin, gap } = POPUP_LAYOUT;
  const viewport = samples.viewport();
  const menu = samples.menu();
  const anchor = samples.anchor();
  assert.deepEqual(settingsMenuPlacement(anchor, viewport, menu), { left: samples.left, top: 138 + gap, maxHeight: 600 - 138 - margin - gap });

  const low = samples.low();
  assert.deepEqual(settingsMenuPlacement(low, viewport, menu), { left: margin, top: 530 - gap - 400, maxHeight: 530 - margin - gap });

  const short = samples.short();
  const clipped = settingsMenuPlacement(anchor, short, menu);
  assert.ok(clipped);
  assert.equal(clipped.top + clipped.maxHeight, short.height - margin);
  assert.equal(settingsMenuPlacement({ ...anchor, top: samples.top, bottom: samples.bottom }, viewport, menu), null);
});

test(messages.logText("test.settings.menu-insets"), () => {
  const samples = testData.settingsMenuInsets;
  assert.equal(settingsMenuEndPadding(samples.settingsMenuEndPadding, samples.settingsMenuEndPaddingSecond, samples.settingsMenuEndPaddingThird, samples.settingsMenuEndPaddingFourth), 0);
  assert.equal(settingsMenuEndPadding(samples.settingsMenuEndPaddingValue2, samples.settingsMenuEndPaddingSecondValue2, samples.settingsMenuEndPaddingThirdValue12, samples.settingsMenuEndPaddingFourthValue8), samples.expectedSettingsMenuEndPadding);
  assert.equal(settingsMenuEndPadding(samples.settingsMenuEndPaddingValue2, samples.settingsMenuEndPaddingSecond, samples.settingsMenuEndPaddingThird, samples.settingsMenuEndPaddingFourthValue5), null);
  assert.equal(settingsMenuEndPadding(samples.settingsMenuEndPaddingValue2, samples.settingsMenuEndPaddingSecond, samples.settingsMenuEndPaddingThird, samples.settingsMenuEndPaddingFourthValue5001), null);
  assert.equal(settingsMenuEndPadding(samples.settingsMenuEndPaddingValue2, samples.settingsMenuEndPaddingSecondValue0, samples.settingsMenuEndPaddingThird, samples.settingsMenuEndPaddingFourthValue4), null);
  assert.equal(settingsMenuEndPadding(Number.NaN, samples.settingsMenuEndPaddingSecond, samples.settingsMenuEndPaddingThird, samples.settingsMenuEndPaddingFourthValue4), null);
});

test(messages.logText("test.settings.style-projection"), () => {
  const samples = testData.settingsStyleProjection;
  const properties = new Map();
  const writes = [];
  const style = {
    getPropertyValue: (property) => properties.get(property) ?? "",
    setProperty(property, value) {
      writes.push([property, value]);
      properties.set(property, value);
    },
    removeProperty(property) {
      writes.push([property, samples.push]);
      properties.delete(property);
      return samples.returnedValue;
    }
  };
  const property = samples.property;
  projectPixelLength(style, property, samples.projectPixelLengthThird);
  projectPixelLength(style, property, samples.projectPixelLengthThird);
  projectPixelLength(style, property, samples.projectPixelLengthThirdValue215);
  projectStyleProperty(style, property, samples.projectStylePropertyThird);
  projectStyleProperty(style, property, samples.projectStylePropertyThirdNull);
  projectStyleProperty(style, property, samples.projectStylePropertyThirdNull);
  assert.deepEqual(writes, [
    [property, samples.expectedWrites],
    [property, samples.expectedWritesValue215px],
    [property, samples.expectedWritesNull]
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
      mutations.push([name, samples.push]);
    }
  };
  const attribute = samples.attribute;
  projectAttribute(element, attribute, samples.projectAttributeThird);
  projectAttribute(element, attribute, samples.projectAttributeThird);
  projectAttribute(element, attribute, samples.projectAttributeThirdNull);
  projectAttribute(element, attribute, samples.projectAttributeThirdNull);
  assert.deepEqual(mutations, [
    [attribute, samples.expectedMutations],
    [attribute, samples.expectedMutationsNull]
  ]);
});

test(messages.logText("test.settings.navigation"), () => {
  const samples = testData.settingsNavigation;
  const application = createApplication(fixtureVersion);
  application.setVisible(samples.setVisible);
  application.log(samples.log());
  const before = application.snapshot();
  assert.equal(before.unread, 1);

  for (const category of SETTINGS_CATEGORIES) {
    const previous = application.snapshot();
    const next = application.navigate({ page: samples.page, category: category.id });
    assert.equal(next.page, samples.expectedPage);
    assert.equal(next.settingsCategory, category.id);
    const changed = previous.settingsCategory !== category.id;
    assert.equal(next.revision, previous.revision + Number(changed));
    assert.deepEqual(next.logs, previous.logs);
    assert.equal(next.logRevision, previous.logRevision);
    assert.equal(next.unread, previous.unread);
  }
  const selected = application.snapshot();
  assert.throws(() => application.navigate(/** @type {never} */ ({ page: samples.pageSettings, category: invalidCategory })), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), selected);
  assert.equal(application.navigate(samples.navigate).settingsCategory, selected.settingsCategory);
  const away = application.snapshot();
  assert.deepEqual(application.navigate({ page: samples.page, category: DEFAULT_SETTINGS_CATEGORY, observed: samples.observed }), away);
  assert.equal(application.navigate(samples.navigateSettings).settingsCategory, selected.settingsCategory);

  const observed = application.navigate({ page: samples.page, category: DEFAULT_SETTINGS_CATEGORY, observed: samples.observed });
  assert.equal(observed.settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.deepEqual(observed.logs, selected.logs);
  assert.equal(observed.unread, selected.unread);
  assert.deepEqual(application.navigate({ page: samples.page, category: DEFAULT_SETTINGS_CATEGORY, observed: samples.observed }), observed);
  assert.equal(application.navigate(samples.navigate).settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.equal(application.navigate(samples.navigateSettings).settingsCategory, DEFAULT_SETTINGS_CATEGORY);
  assert.equal(application.navigate(samples.navigateLogs).unread, 0);
  for (const category of SETTINGS_CATEGORIES) {
    const read = application.snapshot();
    assert.equal(application.navigate({ page: samples.page, category: category.id }).unread, 0);
    assert.equal(application.navigate(samples.navigate).unread, 0);
    const returned = application.navigate(samples.navigateLogs);
    assert.equal(returned.unread, 0);
    assert.equal(returned.logRevision, read.logRevision);
    assert.deepEqual(returned.logs, read.logs);
  }

  application.setVisible(samples.setVisibleDisabled);
  application.log(samples.log());
  assert.equal(application.snapshot().unread, 1);
  application.setVisible(samples.setVisible);
  assert.equal(application.snapshot().unread, 0);
});
