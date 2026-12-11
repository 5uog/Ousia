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
import { assertNaturalLog, assertFixedLog, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.opacity"), async () => {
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
    const opacity = createWindowOpacity(() => available ? window : null, true);
    preferences.connect("opacity", opacity.apply, opacity.read);

    const applied = await preferences.update({ key: "opacity", expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(applied.application.status, "applied");
    assert.equal(applied.application.effective, minimum);
    assert.equal(effective, opacityFraction(minimum));
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
    assert.equal(createDesktopSettings(createSettings(database)).get("opacity"), minimum);
    await preferences.applyStored("opacity");
    assert.equal(operations.length, 2);

    accept = false;
    const rejected = await preferences.update({ key: "opacity", expectedRevision: applied.record.revision, value: maximum });
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, minimum);
    assert.deepEqual(failures, [
      { key: "opacity", error: "error.desktop.apply" }
    ]);

    available = false;
    const pending = await preferences.update({ key: "opacity", expectedRevision: rejected.record.revision, value: minimum });
    assert.equal(pending.application.status, "pending");
    available = true;
    accept = true;
    await preferences.applyStored("opacity");
    assert.equal(preferences.snapshot().opacity.application.effective, minimum);

    const unsupported = createWindowOpacity(() => window, false);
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
    const opacity = connectWindowOpacity(preferences, () => window, true);
    const pending = await preferences.update({ key: "inactiveOpacity", expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(pending.application.status, "pending");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);
    assert.equal(effective, opacityFraction(maximum));

    focused = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(minimum));
    assert.equal(preferences.snapshot().inactiveOpacity.application.status, "applied");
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

    await preferences.update({ key: "inactiveOpacity", expectedRevision: pending.record.revision, value: FOLLOW_ACTIVE_OPACITY });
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
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    preferences.setOperationReporter((message) => operations.push(message));
    const initial = preferences.snapshot().titleBar.record;
    assert.equal(initial.value, "system");
    const pending = await preferences.update({ key: "titleBar", expectedRevision: initial.revision, value: "custom" });
    assert.equal(pending.application.status, "pending");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    preferences.recordEffective("titleBar", "system", undefined, initial.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, "pending");
    assert.equal(preferences.snapshot().titleBar.application.effective, "system");
    assert.equal(operations.length, 1);

    const restored = createDesktopSettings(createSettings(database));
    assert.equal(restored.get("titleBar"), "custom");
    preferences.recordEffective("titleBar", "custom", undefined, pending.record.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, "applied");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
    assert.ok(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: true }));
    assert.ok(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: false }));
    assert.equal(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: "custom" }), false);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.title-bar-observation"), async () => {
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
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require"])(moduleExports, () => transport);
  const { observeTitleBar } = /** @type {typeof import("../../../../../src/ui/client/layout/title-bar-observer.js")} */ (moduleExports);

  const overlay = Object.assign(new EventTarget(), { visible: true });
  const geometryChanged = () => overlay.dispatchEvent(new Event("geometrychange"));
  const disconnect = observeTitleBar(overlay);
  geometryChanged();
  geometryChanged();
  assert.deepEqual(sent, [true]);
  overlay.visible = false;
  geometryChanged();
  overlay.visible = true;
  geometryChanged();
  assert.deepEqual(sent, [true, false, true]);

  pending[0].reject(new Error());
  pending[1].resolve({ ok: true, value: true });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, [true, false, true]);
  assert.deepEqual(failures, []);

  pending[2].resolve({
    ok: false,
    error: { id: "error.settings.conflict" }
  });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, [true, false, true, true]);
  assert.deepEqual(failures, []);

  const currentFailure = new Error();
  pending[3].reject(currentFailure);
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(failures, [currentFailure]);
  geometryChanged();
  assert.deepEqual(sent, [true, false, true, true, true]);
  pending[4].resolve({ ok: true, value: true });
  await new Promise((resolve) => setImmediate(resolve));
  geometryChanged();
  assert.deepEqual(sent, [true, false, true, true, true]);

  overlay.visible = false;
  geometryChanged();
  assert.deepEqual(sent, [true, false, true, true, true, false]);
  disconnect();
  pending[5].reject(new Error());
  await new Promise((resolve) => setImmediate(resolve));
  overlay.visible = true;
  geometryChanged();
  assert.deepEqual(sent, [true, false, true, true, true, false]);
  assert.deepEqual(failures, [currentFailure]);

  const disconnectUnavailable = observeTitleBar();
  assert.deepEqual(sent, [true, false, true, true, true, false, false]);
  pending[6].resolve({ ok: true, value: true });
  disconnectUnavailable();
});

test(messages.logText("test.settings.title-bar-palette"), () => {
  const { createWindowTitleBar } = /** @type {typeof import("../../../../../src/app/lifecycle/windows/presentation/title-bar.js")} */ (load(join(root, "src/app/lifecycle/windows/presentation/title-bar.js")));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
  const { TITLE_BAR_OPTIONS } = load(join(root, "src/config/app/desktop/window.js"));
  let systemDark = false;
  let now = new Date(2026, 0, 1, 6, 59);
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, theme: "dark" }, undefined, undefined, undefined, undefined, () => systemDark, () => now);
  const initial = application.snapshot();
  const titleBar = createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, initial);
  const dark = { color: "#00000000", symbolColor: "#ffffff" };
  const light = { color: "#00000000", symbolColor: "#000000" };
  assert.deepEqual(titleBar.options, { titleBarStyle: "hidden", titleBarOverlay: dark });

  for (const platform of [DESKTOP_PLATFORMS.windows, DESKTOP_PLATFORMS.linux, DESKTOP_PLATFORMS.mac]) {
    const standard = createWindowTitleBar("system", platform, initial);
    assert.deepEqual(standard.options, TITLE_BAR_OPTIONS.system);
    standard.synchronize(initial, () => assert.fail());
    if (platform === DESKTOP_PLATFORMS.windows) continue;

    const custom = createWindowTitleBar("custom", platform, initial);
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
    assert.deepEqual(submitted, []);
    const manualLight = update({ theme: "light" });
    assert.deepEqual(submitted, [light]);
    assert.deepEqual(createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, manualLight).options.titleBarOverlay, light);
    update({ theme: "dark" });
    assert.deepEqual(submitted, [light, dark]);
    update({ theme: "system" });
    assert.deepEqual(submitted, [light, dark, light]);
    systemDark = true;
    application.refreshTheme();
    assert.deepEqual(submitted, [light, dark, light, dark]);
    update({ theme: "scheduled" });
    assert.equal(submitted.length, 4);
    now = new Date(2026, 0, 1, 7, 0);
    application.refreshScheduledTheme();
    assert.deepEqual(submitted.at(-1), light);
    update({
      theme: "custom",
      customTheme: {
        base: "dark",
        colors: {}
      }
    });
    assert.deepEqual(submitted.at(-1), dark);
    update({
      customTheme: {
        base: "dark",
        colors: { background: "#f0f0f0" }
      }
    });
    assert.deepEqual(submitted.at(-1), light);
    update({
      customTheme: {
        base: "light",
        colors: { background: "#101010" }
      }
    });
    assert.deepEqual(submitted.at(-1), dark);
    assert.equal(submitted.length, 8);
    application.desktopChanged();
    titleBar.synchronize(manualLight, () => assert.fail());
    assert.equal(submitted.length, 8);

    const current = application.snapshot();
    const failure = new Error();
    const retry = createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, manualLight);
    assert.throws(() => retry.synchronize(current, () => {
      throw failure;
    }), (error) => error === failure);
    retry.synchronize(current, () => assert.fail());
    const next = update({ theme: "dark" });
    retry.synchronize(next, (palette) => assert.deepEqual(palette, dark));
    retry.synchronize(next, () => assert.fail());
    assertFixedLog({ id: "log.window.title_bar.palette.failed" }, "log.window.title_bar.palette.failed");
  } finally {
    unsubscribe();
  }
});
