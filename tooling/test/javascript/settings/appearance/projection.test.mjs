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
import { ApplicationFailure, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { projectionCases as testData } from "../../fixtures/settings/appearance/projection.fixture.mjs";

test(messages.logText("test.settings.appearance-projection"), () => {
  const samples = testData.settingsAppearanceProjection;
  const application = createApplication(fixtureVersion);
  const observe = (snapshot) => ({ revision: snapshot.projectionRevision, language: snapshot.appearance.language, theme: snapshot.resolvedTheme, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() });

  const initial = application.snapshot();
  const applied = application.confirmAppearance(observe(initial));

  assert.deepEqual(applied.logs.map(({ message }) => message.id), samples.expectedMap());
  assert.deepEqual(application.confirmAppearance(observe(initial)), applied);

  const changed = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...DEFAULT_APPEARANCE, theme: samples.theme }
  });

  const { shareSnapshot } = load(join(root, "src/ui/client/state/snapshot.js"));
  const shared = shareSnapshot(initial, structuredClone(changed));

  assert.notEqual(shared.appearance, initial.appearance);
  assert.equal(shared.appearance.theme, samples.expectedTheme);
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
      download: { ...shared.updates.download, received: samples.received }
    }
  };

  assert.notEqual(shareSnapshot(shared, changedDownload), shared);
  assert.notEqual(shareSnapshot(shared, changedDownload).updates, shared.updates);
  assert.equal(shareSnapshot(shared, changedDownload).updates.preferences, shared.updates.preferences);

  assert.deepEqual(application.confirmAppearance(observe(initial)), changed);
  const confirmed = application.confirmAppearance(observe(changed));
  assertFixedLog(confirmed.logs.at(samples.at).message, "log.appearance.theme.applied.light");

  const japanese = application.setAppearance({
    expectedRevision: confirmed.appearanceRevision,
    value: { ...confirmed.appearance, language: samples.language }
  });
  const projected = application.confirmAppearance(observe(japanese));
  assertFixedLog(projected.logs.at(samples.at).message, "log.appearance.language.applied.ja");
  assert.deepEqual(application.confirmAppearance(observe(japanese)), projected);

  assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: observe(changed) }), true);
  assert.equal(isRequest(samples.isRequest, {
    version: CONTRACT_VERSION,
    input: { revision: changed.appearanceRevision }
  }), false);
});

test(messages.logText("test.settings.icon-logs"), () => {
  const samples = testData.settingsIconLogs;
  const application = createApplication(fixtureVersion);
  const staticImage = samples.staticImage();

  const still = application.setApplicationIcon(staticImage).logs.at(samples.at).message;
  assertFixedLog(still, "log.app.icon.edit.saved.static");

  const repeated = application.setApplicationIcon(staticImage).logs.at(samples.at);
  assert.equal(repeated.count, samples.expectedCount);
  assert.equal(repeated.message.params, undefined);

  const selected = application.setApplicationIcon(samples.setApplicationIcon());
  assertFixedLog(selected.logs.at(samples.at).message, "log.app.icon.selection.saved.default");
  assert.deepEqual(application.setApplicationIcon(samples.setApplicationIcon()), selected);

  const custom = application.setApplicationIcon(samples.setApplicationIconActionSelection());
  assertFixedLog(custom.logs.at(samples.at).message, "log.app.icon.selection.saved.custom");

  for (const playSidebar of samples.playSidebarCases()) {
    const command = {
      ...staticImage,
      animation: { playSidebar }
    };
    const message = application.setApplicationIcon(/** @type {never} */ (command)).logs.at(samples.at).message;
    assertFixedLog(message, `log.app.icon.edit.saved.gif.sidebar.${playSidebar ? samples.assertFixedLogSecond : samples.assertFixedLogSecondDisabled}`);
  }
});

test(messages.logText("test.settings.appearance-storage"), () => {
  const samples = testData.settingsAppearanceStorage;
  let persisted = DEFAULT_APPEARANCE;
  let fail = false;
  const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, (value) => {
    if (fail) throw new ApplicationFailure(samples.applicationFailure());

    persisted = value;
  });

  const previous = application.snapshot();
  const value = { ...DEFAULT_APPEARANCE, theme: samples.theme };
  const accepted = application.setAppearance({ expectedRevision: previous.appearanceRevision, value });

  assert.deepEqual(accepted.appearance, persisted);
  assert.equal(accepted.appearanceRevision, previous.appearanceRevision + 1);

  assert.throws(() => application.setAppearance({ expectedRevision: previous.appearanceRevision, value }), errorId("error.settings.conflict"));

  fail = true;
  assert.throws(() => application.setAppearance({ expectedRevision: accepted.appearanceRevision, value: DEFAULT_APPEARANCE }), errorId("error.storage.settings"));
  assert.deepEqual(application.snapshot(), accepted);
});

test(messages.logText("test.settings.appearance-logs"), () => {
  const samples = testData.settingsAppearanceLogs;
  const { appearanceMessages } = load(join(root, "src/config/settings/appearance/appearance-log.js"));
  const { SPLASH_DURATION } = load(join(root, "src/config/settings/appearance/appearance.js"));
  const { DEFAULT_APPEARANCE } = load(join(root, "src/config/settings/appearance/defaults.js"));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
  const previous = { ...DEFAULT_APPEARANCE, language: samples.language, theme: samples.theme, showTaskbar: samples.showTaskbar, showSplash: samples.showSplash, splashMinimumSeconds: SPLASH_DURATION.initial, playSplashGif: samples.playSplashGif };
  const value = { ...DEFAULT_APPEARANCE, language: samples.languageEn, theme: samples.themeDark, showTaskbar: samples.showTaskbarDisabled, showSplash: samples.showSplashDisabled, splashMinimumSeconds: SPLASH_DURATION.initial + SPLASH_DURATION.step, playSplashGif: samples.playSplashGifDisabled };
  assert.deepEqual(appearanceMessages(previous, previous, DESKTOP_PLATFORMS.windows), samples.expectedAppearanceMessages());
  assert.deepEqual(appearanceMessages(previous, value, DESKTOP_PLATFORMS.windows), [
    samples.expectedAppearanceMessagesId(),
    samples.expectedAppearanceMessages2(),
    samples.expectedAppearanceMessages3(),
    samples.expectedAppearanceMessages4(),
    {
      id: samples.id,
      params: { previous: previous.splashMinimumSeconds, current: value.splashMinimumSeconds }
    },
    samples.expectedAppearanceMessages5()
  ]);
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: samples.showTaskbarDisabled }, DESKTOP_PLATFORMS.mac), samples.expectedAppearanceMessages6());
  assert.deepEqual(appearanceMessages(previous, { ...previous, showTaskbar: samples.showTaskbarDisabled }, DESKTOP_PLATFORMS.linux), samples.expectedAppearanceMessages7());
});
