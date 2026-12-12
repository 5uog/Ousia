/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { root } from "../../fixtures/settings/runtime.fixture.mjs";
import { gainTone, THEME_COLOR_ROLES, isThemeColors, themeContrast, THEME_VISUALS, THEME_VISUAL_KEYS, isThemeVisuals, isThemeVisualValue, sameAppearanceProjection, observeTheme, updateTheme } from "../../fixtures/settings/theme.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, APPEARANCE_STORAGE } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { colorsAndVisualsCases as testData } from "../../fixtures/settings/theme/colors-and-visuals.fixture.mjs";

test(messages.logText("test.settings.theme-accent"), () => {
  const samples = testData.settingsThemeAccent;
  assert.ok(THEME_COLOR_ROLES.includes(samples.includes));
  assert.equal(isThemeColors(samples.isThemeColors()), true);
  for (const invalid of samples.invalidCases()) assert.equal(isThemeColors({ accent: invalid }), false);
  assert.equal(isThemeColors(samples.isThemeColorsUnsupported()), false);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  /** @type {import("../../../../src/config/settings/appearance/appearance.js").Appearance} */
  const value = { ...initial.appearance, theme: samples.theme, customTheme: samples.customTheme() };
  const saved = application.setAppearance({ expectedRevision: initial.appearanceRevision, value });
  assert.equal(saved.logs.at(samples.at).message.id, samples.expectedId);
  assertNaturalLog(saved.logs.at(samples.at).message);
  const observed = { revision: saved.projectionRevision, language: saved.appearance.language, theme: saved.resolvedTheme, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() };
  assert.throws(() => application.confirmAppearance(observed), errorId("error.appearance.projection"));
  const applied = application.confirmAppearance({ ...observed, colors: value.customTheme.colors });
  assert.equal(applied.logs.at(samples.at).message.id, samples.expectedIdLogAppearanceColorApplied);
  assertNaturalLog(applied.logs.at(samples.at).message);
  assert.deepEqual(application.confirmAppearance({ ...observed, colors: value.customTheme.colors }), applied);
  const reset = application.setAppearance({
    expectedRevision: saved.appearanceRevision,
    value: {
      ...value,
      customTheme: { ...value.customTheme, colors: samples.colors() }
    }
  });
  assert.equal(reset.logs.at(samples.at).message.id, samples.expectedIdLogAppearanceColorResetSaved);
  assert.deepEqual(application.confirmAppearance({ ...observed, colors: value.customTheme.colors }), reset);
  const confirmed = application.confirmAppearance({ ...observed, revision: reset.projectionRevision });
  assert.equal(confirmed.logs.at(samples.at).message.id, samples.expectedIdLogAppearanceColorResetApplied);
  assertNaturalLog(confirmed.logs.at(samples.at).message);
  const path = join(root, samples.themeDatabaseFilename);
  let database = openDatabase(path);
  try {
    const settings = createSettings(database);
    const persisted = createApplication(fixtureVersion, DEFAULT_APPEARANCE, (appearance) => settings.writeTyped(APPEARANCE_STORAGE, appearance));
    const before = persisted.snapshot();
    const stored = persisted.setAppearance({
      expectedRevision: before.appearanceRevision,
      value: { ...value, theme: samples.themeDark }
    });
    const inactive = persisted.confirmAppearance({ revision: stored.projectionRevision, language: stored.appearance.language, theme: stored.resolvedTheme, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() });
    assert.equal(inactive.logs.some(({ message }) => message.id === "log.appearance.color.applied"), false);
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => persisted.setAppearance({
      expectedRevision: stored.appearanceRevision,
      value: { ...value, theme: samples.theme }
    }), errorId("error.storage.settings"));
    assert.deepEqual(persisted.snapshot(), inactive);
    database.close();
    database = openDatabase(path);
    assert.deepEqual(createSettings(database).readTyped(APPEARANCE_STORAGE), stored.appearance);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.theme-background"), () => {
  const samples = testData.settingsThemeBackground;
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-panel"), () => {
  const samples = testData.settingsThemePanel;
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-sidebar"), () => {
  const samples = testData.settingsThemeSidebar;
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-text-primary"), () => {
  const samples = testData.settingsThemeTextPrimary;
  assert.equal(themeContrast(samples.themeContrast, samples.whiteContrastColor), samples.expectedThemeContrast);
  assert.equal(themeContrast(samples.identicalContrastColor, samples.whiteContrastColor), 1);
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-border"), () => {
  const samples = testData.settingsThemeBorder;
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-gain-positive"), () => {
  const samples = testData.settingsThemeGainPositive;
  assert.equal(gainTone(samples.gainTone), samples.expectedGainTone);
  assert.equal(gainTone(samples.negativeZeroAmount), samples.expectedGainTone);
  assert.equal(gainTone(samples.smallestPositiveTestAmount), samples.expectedGainTonePositive);
  assert.equal(gainTone(samples.smallestNegativeTestAmount), samples.expectedGainToneNegative);
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-badge-background"), () => {
  const samples = testData.settingsThemeBadgeBackground;
  const colors = samples.colors();
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: samples.theme,
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-visual-boundaries"), () => {
  const samples = testData.settingsThemeVisualBoundaries;
  for (const key of THEME_VISUAL_KEYS) {
    const { minimum, maximum } = THEME_VISUALS[key];
    for (const valid of [minimum, maximum]) assert.ok(isThemeVisualValue(key, valid));
    for (const invalid of [minimum - 1, maximum + 1, minimum + 0.5, NaN, String(maximum)]) assert.equal(isThemeVisualValue(key, invalid), false);
  }
  const { visuals, backgroundImage, backgroundMode, themePresets, highContrast, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(isThemeVisuals({ ...visuals, unrecognised: samples.unrecognised }), false);
  assert.equal(restoreAppearance({ ...DEFAULT_APPEARANCE, highContrast: samples.highContrast }), null);
});

test(messages.logText("test.settings.theme-projection-observation"), () => {
  const samples = testData.settingsThemeProjectionObservation;
  const application = createApplication(fixtureVersion);
  const first = observeTheme(application.snapshot());
  assert.ok(sameAppearanceProjection(first, structuredClone(first)));
  assert.equal(sameAppearanceProjection(first, { ...first, backgroundMode: samples.backgroundMode }), false);
  const next = updateTheme(application, {
    visuals: { ...DEFAULT_APPEARANCE.visuals, glassBlur: THEME_VISUALS.glassBlur.minimum }
  });
  assert.equal(sameAppearanceProjection(first, observeTheme(next)), false);
  assert.throws(() => application.confirmAppearance({ ...observeTheme(next), backgroundMode: samples.backgroundModeNull }), errorId("error.appearance.projection"));

  const confirmed = application.confirmAppearance(observeTheme(next));
  assert.deepEqual(application.confirmAppearance(structuredClone(observeTheme(confirmed))).logs, confirmed.logs);
});

test(messages.logText("test.settings.theme-visual-projection"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = updateTheme(application, {
    visuals: { ...initial.appearance.visuals, shadowStrength: THEME_VISUALS.shadowStrength.minimum }
  });
  const saved = next.logs.find(({ message }) => message.id === "log.appearance.visual.shadowStrength.saved");
  assert.ok(saved);
  assertNaturalLog(saved.message);
  assert.ok(!next.logs.some(({ message }) => message.id === "log.appearance.visual.shadowStrength.applied"));
  assert.deepEqual(application.confirmAppearance(observeTheme(initial)), next);
  assert.throws(() => application.confirmAppearance({ ...observeTheme(next), visuals: initial.appearance.visuals }), errorId("error.appearance.projection"));
  const applied = application.confirmAppearance(observeTheme(next));
  const entry = applied.logs.find(({ message }) => message.id === "log.appearance.visual.shadowStrength.applied");
  assert.ok(entry);
  assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observeTheme(next)), applied);
});
