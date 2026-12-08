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
import { DEFAULT_APPEARANCE } from "../../fixtures/settings/appearance.fixture.mjs";
import { ApplicationFailure, assertFixedLog, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.appearance-projection"), () => {
  const application = createApplication(fixtureVersion);
  const observe = (snapshot) => ({
    revision: snapshot.projectionRevision,
    language: snapshot.appearance.language,
    theme: snapshot.resolvedTheme,
    visuals: DEFAULT_APPEARANCE.visuals,
    backgroundImage: null,
    backgroundMode: DEFAULT_APPEARANCE.backgroundMode,
    highContrast: false,
    colors: {}
  });

  const initial = application.snapshot();
  const applied = application.confirmAppearance(observe(initial));

  assert.deepEqual(applied.logs.map(({ message }) => message.id), ["log.appearance.language.applied.en", "log.appearance.theme.applied.dark"]);
  assert.deepEqual(application.confirmAppearance(observe(initial)), applied);

  const changed = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...DEFAULT_APPEARANCE, theme: "light" }
  });

  const { shareSnapshot } = load(join(root, "src/ui/client/state/snapshot.js"));
  const shared = shareSnapshot(initial, structuredClone(changed));

  assert.notEqual(shared.appearance, initial.appearance);
  assert.equal(shared.appearance.theme, "light");
  assert.equal(shared.appearance.sidebar, initial.appearance.sidebar);
  assert.equal(shared.appearance.typography, initial.appearance.typography);
  assert.equal(shared.appearance.presentation, initial.appearance.presentation);
  assert.equal(shared.desktopSettings, initial.desktopSettings);
  assert.equal(shared.displays, initial.displays);
  assert.equal(shared.updates, initial.updates);
  assert.equal(shared.applicationIcon, initial.applicationIcon);
  assert.equal(shareSnapshot(shared, structuredClone(changed)), shared);
  assert.notEqual(shared.logs, initial.logs);

  const changedDownload = {
    ...shared,
    updates: {
      ...shared.updates,
      download: { ...shared.updates.download, received: 1 }
    }
  };

  assert.notEqual(shareSnapshot(shared, changedDownload), shared);
  assert.notEqual(shareSnapshot(shared, changedDownload).updates, shared.updates);
  assert.equal(shareSnapshot(shared, changedDownload).updates.preferences, shared.updates.preferences);

  assert.deepEqual(application.confirmAppearance(observe(initial)), changed);
  const confirmed = application.confirmAppearance(observe(changed));
  assertFixedLog(confirmed.logs.at(-1).message, "log.appearance.theme.applied.light");

  const japanese = application.setAppearance({
    expectedRevision: confirmed.appearanceRevision,
    value: { ...confirmed.appearance, language: "ja" }
  });
  const projected = application.confirmAppearance(observe(japanese));
  assertFixedLog(projected.logs.at(-1).message, "log.appearance.language.applied.ja");
  assert.deepEqual(application.confirmAppearance(observe(japanese)), projected);

  assert.equal(isRequest("appearanceApplied", { version: CONTRACT_VERSION, input: observe(changed) }), true);
  assert.equal(isRequest("appearanceApplied", {
    version: CONTRACT_VERSION,
    input: { revision: changed.appearanceRevision }
  }), false);
});

test(messages.logText("test.settings.icon-logs"), () => {
  const application = createApplication(fixtureVersion);
  const staticImage = { action: /** @type {const} */ ("save"), pngDataUrl: "", animation: null };

  const still = application.setApplicationIcon(staticImage).logs.at(-1).message;
  assertFixedLog(still, "log.app.icon.edit.saved.static");

  const repeated = application.setApplicationIcon(staticImage).logs.at(-1);
  assert.equal(repeated.count, 2);
  assert.equal(repeated.message.params, undefined);

  const selected = application.setApplicationIcon({ action: "select", selection: "default" });
  assertFixedLog(selected.logs.at(-1).message, "log.app.icon.selection.saved.default");
  assert.deepEqual(application.setApplicationIcon({ action: "select", selection: "default" }), selected);

  const custom = application.setApplicationIcon({ action: "select", selection: "custom" });
  assertFixedLog(custom.logs.at(-1).message, "log.app.icon.selection.saved.custom");

  for (const playSidebar of [true, false]) {
    const command = {
      ...staticImage,
      animation: { playSidebar }
    };
    const message = application.setApplicationIcon(/** @type {never} */ (command)).logs.at(-1).message;
    assertFixedLog(message, `log.app.icon.edit.saved.gif.sidebar.${playSidebar ? "enabled" : "disabled"}`);
  }
});

test(messages.logText("test.settings.appearance-storage"), () => {
  let persisted = DEFAULT_APPEARANCE;
  let fail = false;
  const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, (value) => {
    if (fail) throw new ApplicationFailure({ id: "error.storage.settings" });

    persisted = value;
  });

  const previous = application.snapshot();
  const value = { ...DEFAULT_APPEARANCE, theme: /** @type {const} */ ("light") };
  const accepted = application.setAppearance({ expectedRevision: previous.appearanceRevision, value });

  assert.deepEqual(accepted.appearance, persisted);
  assert.equal(accepted.appearanceRevision, previous.appearanceRevision + 1);

  assert.throws(() => application.setAppearance({ expectedRevision: previous.appearanceRevision, value }), errorId("error.settings.conflict"));

  fail = true;
  assert.throws(() => application.setAppearance({ expectedRevision: accepted.appearanceRevision, value: DEFAULT_APPEARANCE }), errorId("error.storage.settings"));
  assert.deepEqual(application.snapshot(), accepted);
});

test(messages.logText("test.settings.appearance-logs"), () => {
  const { appearanceMessages } = load(join(root, "src/config/settings/appearance/appearance-log.js"));
  const { SPLASH_DURATION } = load(join(root, "src/config/settings/appearance/appearance.js"));
  const { DEFAULT_APPEARANCE } = load(join(root, "src/config/settings/appearance/defaults.js"));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
  const previous = { ...DEFAULT_APPEARANCE, language: "ja", theme: "light", showTaskbar: true, showSplash: true, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: true };
  const value = { ...DEFAULT_APPEARANCE, language: "en", theme: "dark", showTaskbar: false, showSplash: false, splashMinimumSeconds: SPLASH_DURATION.initial + SPLASH_DURATION.step, playSplashGif: false };
  assert.deepEqual(appearanceMessages(previous, previous, DESKTOP_PLATFORMS.windows), []);
  assert.deepEqual(appearanceMessages(previous, value, DESKTOP_PLATFORMS.windows), [
    { id: "log.appearance.language.en" },
    { id: "log.appearance.theme.dark" },
    { id: "log.appearance.taskbar.disabled" },
    { id: "log.appearance.splash.disabled" },
    {
      id: "log.appearance.duration",
      params: { previous: previous.splashMinimumSeconds, current: value.splashMinimumSeconds }
    },
    { id: "log.appearance.gif.disabled" }
  ]);
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: false }, DESKTOP_PLATFORMS.mac), [
    { id: "log.appearance.dock.disabled" }
  ]);
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: false }, DESKTOP_PLATFORMS.linux), [
    { id: "log.appearance.minimized.disabled" }
  ]);
});
