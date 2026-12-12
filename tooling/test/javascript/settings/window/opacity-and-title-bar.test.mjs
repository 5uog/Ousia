/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { compileFunction } from "node:vm";
import messages from "../../../../messages/src/catalog.cjs";
import { root, load } from "../../fixtures/settings/runtime.fixture.mjs";
import { DESKTOP_SETTINGS, createDesktopSettings, WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, opacityFraction, createWindowOpacity, connectWindowOpacity } from "../../fixtures/settings/desktop.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog, assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { opacityAndTitleBarCases as testData } from "../../fixtures/settings/window/opacity-and-title-bar.fixture.mjs";

test(messages.logText("test.settings.opacity"), async () => {
  const samples = testData.settingsOpacity;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    const failures = [];
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));

    const { minimum, maximum } = WINDOW_OPACITY_PERCENT;
    let effective = opacityFraction(maximum);
    let accept = true;
    let available = true;
    const window = {
      isDestroyed: () => false,
      getOpacity: () => effective,
      setOpacity: (value) => {
        if (accept) effective = value;
      }
    };
    const opacity = createWindowOpacity(() => available ? window : samples.createWindowOpacity, samples.supportedOpacityPlatform);
    preferences.connect(samples.connect, opacity.apply, opacity.read);

    const applied = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(applied.application.status, samples.expectedStatus);
    assert.equal(applied.application.effective, minimum);
    assert.equal(effective, opacityFraction(minimum));
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedMap());
    assert.equal(createDesktopSettings(createSettings(database)).get(samples.get), minimum);
    await preferences.applyStored(samples.applyStored);
    assert.equal(operations.length, samples.expectedLength);

    accept = false;
    const rejected = await preferences.update({ key: samples.key, expectedRevision: applied.record.revision, value: maximum });
    assert.equal(rejected.application.status, samples.expectedStatusFailed);
    assert.equal(rejected.application.effective, minimum);
    assert.deepEqual(failures, samples.expectedFailures());

    available = false;
    const pending = await preferences.update({ key: samples.key, expectedRevision: rejected.record.revision, value: minimum });
    assert.equal(pending.application.status, samples.expectedStatusPending);
    available = true;
    accept = true;
    await preferences.applyStored(samples.applyStored);
    assert.equal(preferences.snapshot().opacity.application.effective, minimum);

    const unsupported = createWindowOpacity(() => window, samples.unsupportedOpacityPlatform);
    assert.throws(() => unsupported.apply(minimum), errorId("error.desktop.unsupported"));
    assert.equal(DESKTOP_SETTINGS.opacity.validate(minimum - 1), false);
    assert.equal(DESKTOP_SETTINGS.opacity.validate(maximum + 1), false);
    assert.equal(DESKTOP_SETTINGS.opacity.validate(Number.NaN), false);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.inactive-opacity"), async () => {
  const samples = testData.settingsInactiveOpacity;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    preferences.setOperationReporter((message) => operations.push(message));
    const { minimum, maximum } = WINDOW_OPACITY_PERCENT;
    let focused = true;
    let visible = true;
    let minimized = false;
    let effective = opacityFraction(maximum);
    const window = {
      isDestroyed: () => false,
      isFocused: () => focused,
      isVisible: () => visible,
      isMinimized: () => minimized,
      getOpacity: () => effective,
      setOpacity: (value) => {
        effective = value;
      }
    };
    const opacity = connectWindowOpacity(preferences, () => window, samples.supportedInactiveOpacity);
    const pending = await preferences.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(pending.application.status, samples.expectedStatus);
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedMap());
    assert.equal(effective, opacityFraction(maximum));

    focused = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(minimum));
    assert.equal(preferences.snapshot().inactiveOpacity.application.status, samples.expectedStatusApplied);
    focused = true;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));

    minimized = true;
    focused = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));
    minimized = false;
    visible = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));
    visible = true;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(minimum));

    await preferences.update({ key: samples.key, expectedRevision: pending.record.revision, value: FOLLOW_ACTIVE_OPACITY });
    assert.equal(effective, opacityFraction(maximum));
    assert.equal(preferences.snapshot().inactiveOpacity.application.effective, FOLLOW_ACTIVE_OPACITY);
    const count = operations.length;
    await opacity.reconcile();
    assert.equal(operations.length, count);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.title-bar"), async () => {
  const samples = testData.settingsTitleBar;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    preferences.setOperationReporter((message) => operations.push(message));
    const initial = preferences.snapshot().titleBar.record;
    assert.equal(initial.value, samples.expectedValue);
    const pending = await preferences.update({ key: samples.key, expectedRevision: initial.revision, value: samples.value });
    assert.equal(pending.application.status, samples.expectedStatus);
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedMap());

    preferences.recordEffective(samples.recordEffective, samples.effectiveSystemTitleBar, undefined, initial.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, samples.expectedStatus);
    assert.equal(preferences.snapshot().titleBar.application.effective, samples.expectedEffective);
    assert.equal(operations.length, 1);

    const restored = createDesktopSettings(createSettings(database));
    assert.equal(restored.get(samples.get), samples.expectedGet);
    preferences.recordEffective(samples.recordEffective, samples.effectiveCustomTitleBar, undefined, pending.record.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, samples.expectedStatusApplied);
    assert.deepEqual(operations.map(({ id }) => id), samples.expectedSavedAndAppliedLogs());
    assert.ok(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.input }));
    assert.ok(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.inputDisabled }));
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.inputCustom }), false);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.title-bar-observation"), async () => {
  const samples = testData.settingsTitleBarObservation;
  const filename = join(root, "src/ui/client/layout/title-bar-observer.js");
  const moduleExports = {};
  const sent = [];
  const pending = [];
  const failures = [];

  function observeTitleBarRequest(visible) {
    sent.push(visible);
    return new Promise((resolve, reject) => pending.push({ resolve, reject }));
  }

  function reportClientFailure(error) {
    failures.push(error);
  }

  const transport = {
    desktop: { observeTitleBar: observeTitleBarRequest },
    reportClientFailure
  };
  compileFunction(readFileSync(filename, "utf8"), samples.observerModuleParameters())(moduleExports, () => transport);
  const { observeTitleBar } = /** @type {typeof import("../../../../../src/ui/client/layout/title-bar-observer.js")} */ (moduleExports);

  const overlay = Object.assign(new EventTarget(), samples.visibleOverlayState());
  const geometryChanged = () => overlay.dispatchEvent(new Event(samples.event));
  const disconnect = observeTitleBar(overlay);
  geometryChanged();
  geometryChanged();
  assert.deepEqual(sent, samples.expectedSent());
  overlay.visible = false;
  geometryChanged();
  overlay.visible = true;
  geometryChanged();
  assert.deepEqual(sent, samples.requestsAfterVisibilityChanges());

  pending[0].reject(new Error());
  pending[1].resolve({ ok: samples.ok, value: samples.value });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, samples.requestsAfterVisibilityChanges());
  assert.deepEqual(failures, samples.expectedFailures());

  pending[2].resolve({ ok: samples.okDisabled, error: samples.error() });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, samples.requestsAfterRejectedObservation());
  assert.deepEqual(failures, samples.expectedFailures());

  const currentFailure = new Error();
  pending[3].reject(currentFailure);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(failures, [currentFailure]);
  geometryChanged();
  assert.deepEqual(sent, samples.requestsAfterRetry());
  pending[4].resolve({ ok: samples.ok, value: samples.value });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, samples.requestsAfterRetry());

  overlay.visible = false;
  geometryChanged();
  assert.deepEqual(sent, samples.requestsBeforeDisconnect());
  disconnect();
  pending[5].reject(new Error());
  await new Promise((resolve) => setImmediate(resolve));
  overlay.visible = true;
  geometryChanged();
  assert.deepEqual(sent, samples.requestsBeforeDisconnect());
  assert.deepEqual(failures, [currentFailure]);

  const disconnectUnavailable = observeTitleBar();
  assert.deepEqual(sent, samples.requestsAfterUnavailableOverlay());
  pending[6].resolve({ ok: samples.ok, value: samples.value });
  disconnectUnavailable();
});

test(messages.logText("test.settings.title-bar-palette"), () => {
  const samples = testData.settingsTitleBarPalette;
  const { createWindowTitleBar } = /** @type {typeof import("../../../../../src/app/lifecycle/windows/presentation/title-bar.js")} */ (load(join(root, "src/app/lifecycle/windows/presentation/title-bar.js")));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/constants/desktop-platform.js"));
  const { TITLE_BAR_OPTIONS } = load(join(root, "src/config/app/desktop/window.js"));
  let systemDark = false;
  let now = new Date(samples.date, samples.calendarMonthIndex, samples.calendarDay, samples.dateFourth, samples.dateFifth);
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, theme: samples.theme }, undefined, undefined, undefined, undefined, () => systemDark, () => now);
  const initial = application.snapshot();
  const titleBar = createWindowTitleBar(samples.createWindowTitleBar, DESKTOP_PLATFORMS.windows, initial);
  const dark = samples.dark();
  const light = samples.light();
  assert.deepEqual(titleBar.options, { titleBarStyle: samples.titleBarStyle, titleBarOverlay: dark });

  for (const platform of [DESKTOP_PLATFORMS.windows, DESKTOP_PLATFORMS.linux, DESKTOP_PLATFORMS.mac]) {
    const standard = createWindowTitleBar(samples.createWindowTitleBarSystem, platform, initial);
    assert.deepEqual(standard.options, TITLE_BAR_OPTIONS.system);
    standard.synchronize(initial, () => assert.fail());
    if (platform === DESKTOP_PLATFORMS.windows) continue;

    const custom = createWindowTitleBar(samples.createWindowTitleBar, platform, initial);
    assert.deepEqual(custom.options, TITLE_BAR_OPTIONS.custom);
    custom.synchronize(initial, () => assert.fail());
  }

  /** @type {{ color: string, symbolColor: string }[]} */
  const submitted = [];
  const unsubscribe = application.subscribe((snapshot) => titleBar.synchronize(snapshot, (palette) => submitted.push(palette)));
  /** @param {Partial<import("../../../../../src/config/settings/appearance/appearance.js").Appearance>} change */
  function update(change) {
    const current = application.snapshot();
    return application.setAppearance({
      expectedRevision: current.appearanceRevision,
      value: { ...current.appearance, ...change }
    });
  }

  try {
    application.refreshTheme();
    assert.deepEqual(submitted, samples.expectedSubmitted());
    const manualLight = update(samples.update());
    assert.deepEqual(submitted, [light]);
    assert.deepEqual(createWindowTitleBar(samples.createWindowTitleBar, DESKTOP_PLATFORMS.windows, manualLight).options.titleBarOverlay, light);
    update(samples.updateTheme());
    assert.deepEqual(submitted, [light, dark]);
    update(samples.systemThemeUpdate());
    assert.deepEqual(submitted, [light, dark, light]);
    systemDark = true;
    application.refreshTheme();
    assert.deepEqual(submitted, [light, dark, light, dark]);
    update(samples.scheduledThemeUpdate());
    assert.equal(submitted.length, samples.expectedLength);
    now = new Date(samples.date, samples.calendarMonthIndex, samples.calendarDay, samples.scheduledTransitionHour, samples.scheduledTransitionMinute);
    application.refreshScheduledTheme();
    assert.deepEqual(submitted.at(samples.at), light);
    update(samples.updateThemeCustomTheme());
    assert.deepEqual(submitted.at(samples.at), dark);
    update(samples.updateCustomTheme());
    assert.deepEqual(submitted.at(samples.at), light);
    update(samples.customLightPaletteUpdate());
    assert.deepEqual(submitted.at(samples.at), dark);
    assert.equal(submitted.length, samples.expectedPaletteSubmissionCount);
    application.desktopChanged();
    titleBar.synchronize(manualLight, () => assert.fail());
    assert.equal(submitted.length, samples.expectedPaletteSubmissionCount);

    const current = application.snapshot();
    const failure = new Error();
    const retry = createWindowTitleBar(samples.createWindowTitleBar, DESKTOP_PLATFORMS.windows, manualLight);
    assert.throws(() => retry.synchronize(current, () => {
      throw failure;
    }), (error) => error === failure);
    retry.synchronize(current, () => assert.fail());
    const next = update(samples.updateTheme());
    retry.synchronize(next, (palette) => assert.deepEqual(palette, dark));
    retry.synchronize(next, () => assert.fail());
    assertFixedLog(samples.assertFixedLog(), "log.window.title_bar.palette.failed");
  } finally {
    unsubscribe();
  }
});
