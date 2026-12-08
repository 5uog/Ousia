/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../../messages/src/catalog.cjs";
import { root } from "../../fixtures/settings/runtime.fixture.mjs";
import { gainTone, THEME_COLOR_ROLES, isThemeColors, themeContrast, THEME_VISUALS, THEME_VISUAL_KEYS, isThemeVisuals, isThemeVisualValue, sameAppearanceProjection, observeTheme, updateTheme } from "../../fixtures/settings/theme.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, APPEARANCE_STORAGE } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { assertNaturalLog, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.theme-accent"), () => {
  assert.ok(THEME_COLOR_ROLES.includes("accent"));
  assert.equal(isThemeColors({ accent: "#123abc" }), true);
  for (const invalid of ["red", "url(https://invalid)", "#123", "#123456; color: red"]) assert.equal(isThemeColors({ accent: invalid }), false);
  assert.equal(isThemeColors({ unsupported: "#123abc" }), false);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  /** @type {import("../../../../../src/config/settings/appearance/appearance.js").Appearance} */
  const value = {
    ...initial.appearance,
    theme: "custom",
    customTheme: {
      base: "dark",
      colors: { accent: "#123abc" }
    }
  };
  const saved = application.setAppearance({ expectedRevision: initial.appearanceRevision, value });
  assert.equal(saved.logs.at(-1).message.id, "log.appearance.color.saved");
  assertNaturalLog(saved.logs.at(-1).message);
  const observed = {
    revision: saved.projectionRevision,
    language: saved.appearance.language,
    theme: saved.resolvedTheme,
    visuals: DEFAULT_APPEARANCE.visuals,
    backgroundImage: null,
    backgroundMode: DEFAULT_APPEARANCE.backgroundMode,
    highContrast: false,
    colors: {}
  };
  assert.throws(() => application.confirmAppearance(observed), errorId("error.appearance.projection"));
  const applied = application.confirmAppearance({ ...observed, colors: value.customTheme.colors });
  assert.equal(applied.logs.at(-1).message.id, "log.appearance.color.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  assert.deepEqual(application.confirmAppearance({ ...observed, colors: value.customTheme.colors }), applied);
  const reset = application.setAppearance({
    expectedRevision: saved.appearanceRevision,
    value: {
      ...value,
      customTheme: {
        ...value.customTheme,
        colors: {}
      }
    }
  });
  assert.equal(reset.logs.at(-1).message.id, "log.appearance.color.reset.saved");
  assert.deepEqual(application.confirmAppearance({ ...observed, colors: value.customTheme.colors }), reset);
  const confirmed = application.confirmAppearance({ ...observed, revision: reset.projectionRevision });
  assert.equal(confirmed.logs.at(-1).message.id, "log.appearance.color.reset.applied");
  assertNaturalLog(confirmed.logs.at(-1).message);
  const path = join(root, "theme-settings.sqlite3");
  let database = openDatabase(path);
  try {
    const settings = createSettings(database);
    const persisted = createApplication(fixtureVersion, DEFAULT_APPEARANCE, (appearance) => settings.writeTyped(APPEARANCE_STORAGE, appearance));
    const before = persisted.snapshot();
    const stored = persisted.setAppearance({
      expectedRevision: before.appearanceRevision,
      value: { ...value, theme: "dark" }
    });
    const inactive = persisted.confirmAppearance({
      revision: stored.projectionRevision,
      language: stored.appearance.language,
      theme: stored.resolvedTheme,
      visuals: DEFAULT_APPEARANCE.visuals,
      backgroundImage: null,
      backgroundMode: DEFAULT_APPEARANCE.backgroundMode,
      highContrast: false,
      colors: {}
    });
    assert.equal(inactive.logs.some(({ message }) => message.id === "log.appearance.color.applied"), false);
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => persisted.setAppearance({
      expectedRevision: stored.appearanceRevision,
      value: { ...value, theme: "custom" }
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
  const colors = { "background": "#123abc" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-panel"), () => {
  const colors = { "panel": "#123abc" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-sidebar"), () => {
  const colors = { "sidebar": "#123abc" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-text-primary"), () => {
  assert.equal(themeContrast("#000000", "#ffffff"), 21);
  assert.equal(themeContrast("#ffffff", "#ffffff"), 1);
  const colors = { "text-primary": "#123abc", "text-secondary": "#abcdef" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-border"), () => {
  const colors = { "border": "#123abc" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-gain-positive"), () => {
  assert.equal(gainTone("0.00000000"), "neutral");
  assert.equal(gainTone("-0.00000000"), "neutral");
  assert.equal(gainTone("0.00000001"), "positive");
  assert.equal(gainTone("-0.00000001"), "negative");
  const colors = { "gain-positive": "#123abc", "gain-negative": "#abcdef", "gain-neutral": "#123abc" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-badge-background"), () => {
  const colors = { "badge-background": "#123abc", "badge-foreground": "#abcdef" };
  assert.equal(isThemeColors(colors), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: { ...initial.appearance.customTheme, colors }
    }
  });
  const saved = next.logs.filter(({ message }) => message.id === "log.appearance.color.saved");
  assert.equal(saved.length, Object.keys(colors).length);
  for (const entry of saved) assertNaturalLog(entry.message);
  const observed = { revision: next.projectionRevision, language: next.appearance.language, theme: next.resolvedTheme, visuals: next.appearance.visuals, backgroundImage: null, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: false, colors };
  const applied = application.confirmAppearance(observed);
  const confirmed = applied.logs.filter(({ message }) => message.id === "log.appearance.color.applied");
  assert.equal(confirmed.length, Object.keys(colors).length);
  for (const entry of confirmed) assertNaturalLog(entry.message);
  assert.deepEqual(application.confirmAppearance(observed), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(next.appearance))), next.appearance);
});

test(messages.logText("test.settings.theme-visual-boundaries"), () => {
  for (const key of THEME_VISUAL_KEYS) {
    const { minimum, maximum } = THEME_VISUALS[key];
    for (const valid of [minimum, maximum]) assert.ok(isThemeVisualValue(key, valid));
    for (const invalid of [minimum - 1, maximum + 1, minimum + 0.5, NaN, String(maximum)]) assert.equal(isThemeVisualValue(key, invalid), false);
  }
  const { visuals, backgroundImage, backgroundMode, themePresets, highContrast, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(isThemeVisuals({ ...visuals, unrecognised: 0 }), false);
  assert.equal(restoreAppearance({ ...DEFAULT_APPEARANCE, highContrast: "true" }), null);
});

test(messages.logText("test.settings.theme-projection-observation"), () => {
  const application = createApplication(fixtureVersion);
  const first = observeTheme(application.snapshot());
  assert.ok(sameAppearanceProjection(first, structuredClone(first)));
  assert.equal(sameAppearanceProjection(first, { ...first, backgroundMode: "repeat" }), false);
  const next = updateTheme(application, {
    visuals: { ...DEFAULT_APPEARANCE.visuals, glassBlur: THEME_VISUALS.glassBlur.minimum }
  });
  assert.equal(sameAppearanceProjection(first, observeTheme(next)), false);
  assert.throws(() => application.confirmAppearance({ ...observeTheme(next), backgroundMode: null }), errorId("error.appearance.projection"));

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
