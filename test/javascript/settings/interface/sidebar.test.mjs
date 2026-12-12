/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { SETTINGS_CATEGORIES, SEARCH_TARGETS, isNavigationIntent } from "../../fixtures/settings/navigation.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance } from "../../fixtures/settings/appearance.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { DEFAULT_SIDEBAR, SIDEBAR_WIDTH, isSidebarValues, restoreSidebar, changeSidebar, observeSidebar } from "../../fixtures/settings/interface.fixture.mjs";
import { sidebarCases as testData } from "../../fixtures/settings/interface/sidebar.fixture.mjs";

test(messages.logText("test.settings.sidebar-width"), () => {
  const samples = testData.settingsSidebarWidth;
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const width = SIDEBAR_WIDTH.choices.at(samples.at);
  const saved = changeSidebar(application, { width });
  assert.equal(saved.logs.at(samples.at).message.id, samples.expectedId);
  assertNaturalLog(saved.logs.at(samples.at).message);
  assert.deepEqual(observeSidebar(application, initial), saved);
  const failed = observeSidebar(application, saved, samples.failedWidthObservation());
  assert.equal(failed.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceFailed);
  assert.deepEqual(observeSidebar(application, saved, samples.failedWidthObservation()), failed);
  const applied = observeSidebar(application, saved, { width });
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedIdLogSidebarApplied);
  assertNaturalLog(applied.logs.at(samples.at).message);
  assert.deepEqual(observeSidebar(application, saved, { width }), applied);

  const publications = [];
  const unsubscribe = application.subscribe((snapshot) => publications.push(snapshot));
  assert.deepEqual(observeSidebar(application, saved, { width: SIDEBAR_WIDTH.initial }), applied);
  assert.deepEqual(observeSidebar(application, saved, { width }), applied);
  assert.equal(publications.length, 0);
  const lost = observeSidebar(application, saved, samples.failedWidthObservation());
  assert.equal(lost.logs.at(samples.at).message.id, samples.expectedIdLogInterfaceFailed);
  const restored = observeSidebar(application, saved, { width: SIDEBAR_WIDTH.initial });
  assert.equal(restored.logs.at(samples.at).message.id, samples.expectedIdLogSidebarWidthAdjusted);
  assert.equal(publications.length, samples.expectedLength);
  unsubscribe();
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(saved.appearance))), saved.appearance);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, width: samples.width }), false);
  const { sidebar, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy).sidebar, sidebar);
  assert.deepEqual(restoreSidebar(samples.restoreSidebar()), DEFAULT_SIDEBAR);
});

test(messages.logText("test.settings.sidebar-placement"), () => {
  const samples = testData.settingsSidebarPlacement;
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, samples.rightPlacement());
  assert.equal(saved.appearance.sidebar.placement, samples.expectedPlacement);
  const applied = observeSidebar(application, saved);
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedId);
  assertNaturalLog(applied.logs.at(samples.at).message);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, placement: samples.placement }), false);
});

test(messages.logText("test.settings.sidebar-mode"), () => {
  const samples = testData.settingsSidebarMode;
  const application = createApplication(fixtureVersion);
  const width = SIDEBAR_WIDTH.choices.at(samples.at);
  const saved = changeSidebar(application, { mode: "icons", width });
  const applied = observeSidebar(application, saved, samples.unmeasuredWidth());
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedId);
  const expanded = changeSidebar(application, { mode: "labels" });
  const observed = observeSidebar(application, expanded, { width });
  assert.ok(observed.logs.some(({ message }) => message.id === "log.sidebar.applied" && message.params.setting.id === "ui.sidebar.width"));
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, mode: "invalid" }), false);
});

test(messages.logText("test.settings.sidebar-collapse"), () => {
  const samples = testData.settingsSidebarCollapse;
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, samples.enableAutoCollapse());
  const contracted = observeSidebar(application, saved, samples.unmeasuredWidthAndMode());
  assert.equal(contracted.appearance.sidebar.mode, DEFAULT_SIDEBAR.mode);
  assert.equal(contracted.logs.at(samples.at).message.id, samples.expectedId);
  const expanded = observeSidebar(application, saved);
  assert.deepEqual(expanded.logs, contracted.logs);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, autoCollapse: samples.autoCollapse }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: samples.autoCollapseEnabled }), false);
  assert.deepEqual(restoreSidebar({ ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: samples.autoCollapseEnabled }), { ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: samples.autoCollapseDisabled });
  const compact = changeSidebar(application, samples.fixedIconMode());
  const changes = compact.logs.slice(expanded.logs.length);
  assert.equal(compact.appearance.sidebar.autoCollapse, false);
  assert.ok(changes.some(({ message }) => message.id === "log.interface.saved" && message.params.setting.id === "ui.sidebar.mode"));
  assert.ok(changes.some(({ message }) => message.id === "log.interface.saved" && message.params.setting.id === "ui.sidebar.autoCollapse"));
  for (const { message } of changes) assertNaturalLog(message);

  const applied = observeSidebar(application, compact, samples.unmeasuredWidth());
  assert.ok(applied.logs.slice(compact.logs.length).some(({ message }) => message.id === "log.sidebar.applied" && message.params.setting.id === "ui.sidebar.autoCollapse"));
  assert.deepEqual(restoreAppearance(applied.appearance), applied.appearance);
});

test(messages.logText("test.settings.sidebar-order"), () => {
  const samples = testData.settingsSidebarOrder;
  const { DEFAULT_PAGE_ORDER, restorePageOrder, moveSidebarItem } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const order = [...DEFAULT_PAGE_ORDER].reverse();
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { order });
  assert.deepEqual(saved.appearance.sidebar.order, order);
  assertNaturalLog(observeSidebar(application, saved).logs.at(samples.at).message);
  assert.deepEqual(restoreSidebar({
    order: [...order, order[0], samples.order]
  }).order, order);
  assert.deepEqual(restorePageOrder([order[0]]), [order[0], ...DEFAULT_PAGE_ORDER.filter((page) => page !== order[0])]);
  const [first, ...following] = DEFAULT_PAGE_ORDER;
  const moved = moveSidebarItem(DEFAULT_PAGE_ORDER, first, DEFAULT_PAGE_ORDER.length - 1);
  assert.deepEqual(moved, [...following, first]);
  assert.deepEqual(moveSidebarItem(moved, first, samples.firstPosition), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, samples.negativePosition), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, DEFAULT_PAGE_ORDER.length), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, samples.firstPosition), DEFAULT_PAGE_ORDER);
  const withHidden = changeSidebar(application, {
    hidden: [first],
    order: moved
  });
  assert.deepEqual(withHidden.appearance.sidebar.hidden, [first]);
  assert.deepEqual(withHidden.appearance.sidebar.order, moved);
  assertNaturalLog(observeSidebar(application, withHidden).logs.at(samples.at).message);
  assert.equal(isSidebarValues({
    ...DEFAULT_SIDEBAR,
    order: [order[0], order[0], order[0]]
  }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, order: samples.incompleteOrder() }), false);
});

test(messages.logText("test.settings.sidebar-hidden"), () => {
  const samples = testData.settingsSidebarHidden;
  const { DEFAULT_PAGE_ORDER, visiblePages, isHideablePage } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const hideable = DEFAULT_PAGE_ORDER.filter(isHideablePage);
  const protectedPages = DEFAULT_PAGE_ORDER.filter((page) => !isHideablePage(page));
  assert.deepEqual(protectedPages, samples.expectedProtectedPages());
  assert.throws(() => changeSidebar(application, { hidden: DEFAULT_PAGE_ORDER }), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), initial);

  const saved = changeSidebar(application, { hidden: hideable });
  assert.equal(saved.page, initial.page);
  assert.deepEqual(visiblePages(saved.appearance.sidebar), protectedPages);
  assert.deepEqual(visiblePages({ ...saved.appearance.sidebar, hidden: DEFAULT_PAGE_ORDER }), protectedPages);
  assertNaturalLog(observeSidebar(application, saved).logs.at(samples.at).message);
  assert.ok(SEARCH_TARGETS.some(({ page, label }) => page === "settings" && label === "ui.settings"));
  assert.deepEqual(restoreSidebar({
    hidden: [samples.hidden, ...DEFAULT_PAGE_ORDER, ...DEFAULT_PAGE_ORDER]
  }).hidden, hideable);
  const legacy = {
    ...saved.appearance,
    sidebar: { ...saved.appearance.sidebar, hidden: DEFAULT_PAGE_ORDER }
  };
  assert.deepEqual(restoreAppearance(legacy), saved.appearance);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, hidden: protectedPages }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, hidden: samples.unknownHiddenPages() }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, hidden: samples.sparseHiddenPages() }), false);
});

test(messages.logText("test.settings.sidebar-favorites"), () => {
  const samples = testData.settingsSidebarFavorites;
  const { FAVORITE_DESTINATIONS, moveSidebarItem } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const favorites = FAVORITE_DESTINATIONS.map(({ id }) => id);
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { favorites });
  assert.deepEqual(saved.appearance.sidebar.favorites, favorites);
  assertNaturalLog(observeSidebar(application, saved).logs.at(samples.at).message);
  assert.deepEqual(restoreSidebar({
    favorites: [...favorites, favorites[0], samples.favorites]
  }).favorites, favorites);
  assert.equal(isSidebarValues({
    ...DEFAULT_SIDEBAR,
    favorites: [favorites[0], favorites[0]]
  }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, favorites: samples.sparseFavorites() }), false);
  for (const { intent } of FAVORITE_DESTINATIONS) assert.equal(isNavigationIntent(intent), true);
  for (const { id, label } of SETTINGS_CATEGORIES) assert.ok(SEARCH_TARGETS.some((target) => target.category === id && target.label === label));
  assert.equal(new Set(SEARCH_TARGETS.map(({ target }) => target)).size, SEARCH_TARGETS.length);
  const [first, ...following] = favorites;
  const reordered = moveSidebarItem(favorites, first, favorites.length - 1);
  const moved = changeSidebar(application, { favorites: reordered });
  assert.deepEqual(moved.appearance.sidebar.favorites, [...following, first]);
  assertNaturalLog(observeSidebar(application, moved).logs.at(samples.at).message);
  assert.deepEqual(restoreSidebar({ favorites: reordered }).favorites, reordered);
  const removed = changeSidebar(application, samples.clearFavorites());
  assert.deepEqual(removed.appearance.sidebar.favorites, samples.expectedFavorites());
});
