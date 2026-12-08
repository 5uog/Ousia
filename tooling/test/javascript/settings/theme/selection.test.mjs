/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { RENDERER_OPERATION, CONTRACT_VERSION, isRequest, isErrorId } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_CUSTOM_THEME, isCustomTheme, sameCustomTheme, DEFAULT_THEME_SCHEDULE, isThemeSchedule, scheduledTheme, resolveTheme } from "../../fixtures/settings/theme.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { ApplicationFailure, translate, diagnosticCatalogs, assertNaturalLog, assertFixedLog, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.system-theme"), () => {
  let dark = true;
  const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, undefined, () => dark);
  const initial = application.snapshot();
  const selected = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, theme: "system" }
  });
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
  assert.equal(selected.resolvedTheme, "dark");
  application.confirmAppearance(observe(selected));
  dark = false;
  const changed = application.refreshTheme();
  assert.equal(changed.appearance.theme, "system");
  assert.equal(changed.appearanceRevision, selected.appearanceRevision);
  assert.equal(changed.resolvedTheme, "light");
  assert.deepEqual(application.confirmAppearance(observe(selected)), changed);
  assert.throws(() => application.confirmAppearance({ ...observe(changed), theme: "dark" }), errorId("error.appearance.projection"));
  const confirmed = application.confirmAppearance(observe(changed));
  assertFixedLog(confirmed.logs.at(-1).message, "log.appearance.theme.applied.light");
  assert.deepEqual(application.refreshTheme(), confirmed);
  assert.equal(resolveTheme({ ...DEFAULT_APPEARANCE, theme: "light" }, true), "light");

  assert.equal(isErrorId("error.appearance.projection"), true);
  assert.equal(isErrorId("diagnostic.appearance.projection"), false);
  for (const language of LANGUAGES) {
    const localized = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, language, theme: "light" });
    const before = localized.snapshot();
    const expected = translate(language, { id: "ui.theme.light" });
    const observed = translate(language, { id: "ui.theme.dark" });
    const detail = diagnosticCatalogs[language]["diagnostic.appearance.projection"].replace("{expected}", expected).replace("{observed}", observed);

    assert.throws(() => localized.confirmAppearance({ ...observe(before), theme: "dark" }), (error) => {
      assert.ok(error instanceof ApplicationFailure);
      assert.deepEqual(error.error, { id: "error.appearance.projection" });
      assert.equal(error.diagnostic, detail);
      return true;
    });
    assert.deepEqual(localized.snapshot(), before);

    for (const [id, template] of Object.entries(diagnosticCatalogs[language])) {
      if (!isErrorId(id)) continue;

      assert.doesNotMatch(template, /\{\w+\}/u);
    }
  }
});

test(messages.logText("test.settings.theme-schedule"), () => {
  const at = (hour, minute) => new Date(2026, 0, 1, hour, minute);
  for (const [hour, minute, expected] of /** @type {[number, number, string][]} */ ([
    [6, 59, "dark"],
    [7, 0, "light"],
    [18, 59, "light"],
    [19, 0, "dark"],
    [0, 0, "dark"]
  ])) {
    assert.equal(scheduledTheme(DEFAULT_THEME_SCHEDULE, at(hour, minute)), expected);
  }
  const overnight = { light: "20:00", dark: "06:00" };
  assert.equal(scheduledTheme(overnight, at(0, 0)), "light");
  assert.equal(scheduledTheme(overnight, at(6, 0)), "dark");
  assert.equal(isThemeSchedule({ light: "24:00", dark: "06:00" }), false);
  assert.equal(isThemeSchedule({ light: "06:00", dark: "06:00" }), false);
  const { themeSchedule: _schedule, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(restoreAppearance({
    ...legacy,
    themeSchedule: { light: "12:00", dark: "12:00" }
  }), null);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, themeSchedule: overnight }
  });
  assertNaturalLog(next.logs.at(-1).message);
  assert.equal(next.resolvedTheme, initial.resolvedTheme);
  assert.deepEqual(application.setAppearance({ expectedRevision: next.appearanceRevision, value: structuredClone(next.appearance) }), next);
  let now = at(6, 59);
  const scheduled = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, theme: "scheduled" }, undefined, undefined, undefined, undefined, () => false, () => now);
  const before = scheduled.snapshot();
  const observed = {
    revision: before.projectionRevision,
    language: before.appearance.language,
    theme: before.resolvedTheme,
    visuals: DEFAULT_APPEARANCE.visuals,
    backgroundImage: null,
    backgroundMode: DEFAULT_APPEARANCE.backgroundMode,
    highContrast: false,
    colors: {}
  };
  scheduled.confirmAppearance(observed);
  now = at(7, 0);
  scheduled.refreshScheduledTheme();
  const transitioned = scheduled.snapshot();
  assert.equal(transitioned.resolvedTheme, "light");
  assert.equal(transitioned.appearanceRevision, before.appearanceRevision);
  assert.deepEqual(scheduled.confirmAppearance(observed), transitioned);
  const applied = scheduled.confirmAppearance({ ...observed, revision: transitioned.projectionRevision, theme: "light" });
  assertFixedLog(applied.logs.at(-1).message, "log.appearance.theme.applied.light");
  scheduled.refreshScheduledTheme();
  assert.deepEqual(scheduled.snapshot(), applied);
});

test(messages.logText("test.settings.custom-theme"), () => {
  const { customTheme: _custom, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(isCustomTheme({
    base: "system",
    colors: {}
  }), false);
  assert.equal(isCustomTheme({
    base: "dark",
    colors: {},
    css: "body {}"
  }), false);
  assert.equal(sameCustomTheme(DEFAULT_CUSTOM_THEME, structuredClone(DEFAULT_CUSTOM_THEME)), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: {
      ...initial.appearance,
      theme: "custom",
      customTheme: {
        base: "light",
        colors: {}
      }
    }
  });
  assert.equal(next.resolvedTheme, "light");
  assertFixedLog(next.logs.at(-1).message, "log.appearance.custom.base.light");
  const confirmed = application.confirmAppearance({
    revision: next.projectionRevision,
    language: next.appearance.language,
    theme: "light",
    visuals: DEFAULT_APPEARANCE.visuals,
    backgroundImage: null,
    backgroundMode: DEFAULT_APPEARANCE.backgroundMode,
    highContrast: false,
    colors: {}
  });
  assertFixedLog(confirmed.logs.at(-1).message, "log.appearance.theme.custom.applied");
  assert.equal(isRequest("reportRendererOperation", { version: CONTRACT_VERSION, input: RENDERER_OPERATION.themeCancelled }), true);
  assert.deepEqual(application.setAppearance({ expectedRevision: confirmed.appearanceRevision, value: structuredClone(confirmed.appearance) }), confirmed);
});
