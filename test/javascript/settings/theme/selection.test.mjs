/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { RENDERER_OPERATION, CONTRACT_VERSION, isRequest, isErrorId } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_CUSTOM_THEME, isCustomTheme, sameCustomTheme, DEFAULT_THEME_SCHEDULE, isThemeSchedule, scheduledTheme, resolveTheme } from "../../fixtures/settings/theme.fixture.mjs";
import { DEFAULT_APPEARANCE, restoreAppearance, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { ApplicationFailure, translate, diagnosticCatalogs, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog, assertFixedLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { selectionCases as testData } from "../../fixtures/settings/theme/selection.fixture.mjs";

test(messages.logText("test.settings.system-theme"), () => {
  const samples = testData.settingsSystemTheme;
  let dark = true;
  const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, undefined, () => dark);
  const initial = application.snapshot();
  const selected = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, theme: samples.theme }
  });
  const observe = (snapshot) => ({ revision: snapshot.projectionRevision, language: snapshot.appearance.language, theme: snapshot.resolvedTheme, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() });
  assert.equal(selected.resolvedTheme, samples.expectedResolvedTheme);
  application.confirmAppearance(observe(selected));
  dark = false;
  const changed = application.refreshTheme();
  assert.equal(changed.appearance.theme, samples.expectedTheme);
  assert.equal(changed.appearanceRevision, selected.appearanceRevision);
  assert.equal(changed.resolvedTheme, samples.expectedResolvedThemeLight);
  assert.deepEqual(application.confirmAppearance(observe(selected)), changed);
  assert.throws(() => application.confirmAppearance({ ...observe(changed), theme: samples.themeDark }), errorId("error.appearance.projection"));
  const confirmed = application.confirmAppearance(observe(changed));
  assertFixedLog(confirmed.logs.at(samples.at).message, "log.appearance.theme.applied.light");
  assert.deepEqual(application.refreshTheme(), confirmed);
  assert.equal(resolveTheme({ ...DEFAULT_APPEARANCE, theme: samples.themeLight }, samples.systemDarkPreference), samples.expectedResolveTheme);

  assert.equal(isErrorId(samples.isErrorId), true);
  assert.equal(isErrorId(samples.isErrorIdDiagnosticAppearanceProjection), false);
  for (const language of LANGUAGES) {
    const localized = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, language, theme: samples.localizedLightTheme });
    const before = localized.snapshot();
    const expected = translate(language, samples.lightThemeLabel());
    const observed = translate(language, samples.darkThemeLabel());
    const detail = diagnosticCatalogs[language]["diagnostic.appearance.projection"].replace(samples.replace, expected).replace(samples.observedThemePlaceholder, observed);

    assert.throws(() => localized.confirmAppearance({ ...observe(before), theme: samples.themeDark }), (error) => {
      assert.ok(error instanceof ApplicationFailure);
      assert.deepEqual(error.error, samples.expectedError());
      assert.equal(error.diagnostic, detail);
      return true;
    });
    assert.deepEqual(localized.snapshot(), before);

    for (const [id, template] of Object.entries(diagnosticCatalogs[language])) {
      if (!isErrorId(id)) continue;

      assert.doesNotMatch(template, samples.expectedTemplate());
    }
  }
});

test(messages.logText("test.settings.theme-schedule"), () => {
  const samples = testData.settingsThemeSchedule;
  const at = (hour, minute) => new Date(samples.date, samples.calendarMonthIndex, samples.calendarDay, hour, minute);
  for (const [hour, minute, expected] of /** @type {[number, number, string][]} */ (samples.daytimeBoundaryCases())) {
    assert.equal(scheduledTheme(DEFAULT_THEME_SCHEDULE, at(hour, minute)), expected);
  }
  const overnight = samples.overnight();
  assert.equal(scheduledTheme(overnight, at(samples.at, samples.wholeHourMinute)), samples.expectedScheduledTheme);
  assert.equal(scheduledTheme(overnight, at(samples.overnightEndHour, samples.wholeHourMinute)), samples.expectedScheduledThemeDark);
  assert.equal(isThemeSchedule(samples.isThemeSchedule()), false);
  assert.equal(isThemeSchedule(samples.isThemeScheduleLightDark()), false);
  const { themeSchedule: _schedule, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(restoreAppearance({ ...legacy, themeSchedule: samples.themeSchedule() }), null);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, themeSchedule: overnight }
  });
  assertNaturalLog(next.logs.at(samples.latestLogIndex).message);
  assert.equal(next.resolvedTheme, initial.resolvedTheme);
  assert.deepEqual(application.setAppearance({ expectedRevision: next.appearanceRevision, value: structuredClone(next.appearance) }), next);
  let now = at(samples.overnightEndHour, samples.lastMinuteBeforeTransition);
  const scheduled = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, theme: samples.theme }, undefined, undefined, undefined, undefined, () => false, () => now);
  const before = scheduled.snapshot();
  const observed = { revision: before.projectionRevision, language: before.appearance.language, theme: before.resolvedTheme, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() };
  scheduled.confirmAppearance(observed);
  now = at(samples.daytimeTransitionHour, samples.wholeHourMinute);
  scheduled.refreshScheduledTheme();
  const transitioned = scheduled.snapshot();
  assert.equal(transitioned.resolvedTheme, samples.expectedResolvedTheme);
  assert.equal(transitioned.appearanceRevision, before.appearanceRevision);
  assert.deepEqual(scheduled.confirmAppearance(observed), transitioned);
  const applied = scheduled.confirmAppearance({ ...observed, revision: transitioned.projectionRevision, theme: samples.themeLight });
  assertFixedLog(applied.logs.at(samples.latestLogIndex).message, "log.appearance.theme.applied.light");
  scheduled.refreshScheduledTheme();
  assert.deepEqual(scheduled.snapshot(), applied);
});

test(messages.logText("test.settings.custom-theme"), () => {
  const samples = testData.settingsCustomTheme;
  const { customTheme: _custom, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.equal(isCustomTheme(samples.isCustomTheme()), false);
  assert.equal(isCustomTheme(samples.isCustomThemeBaseColorsCss()), false);
  assert.equal(sameCustomTheme(DEFAULT_CUSTOM_THEME, structuredClone(DEFAULT_CUSTOM_THEME)), true);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const next = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, theme: samples.theme, customTheme: samples.customTheme() }
  });
  assert.equal(next.resolvedTheme, samples.expectedResolvedTheme);
  assertFixedLog(next.logs.at(samples.at).message, "log.appearance.custom.base.light");
  const confirmed = application.confirmAppearance({ revision: next.projectionRevision, language: next.appearance.language, theme: samples.themeLight, visuals: DEFAULT_APPEARANCE.visuals, backgroundImage: samples.backgroundImage, backgroundMode: DEFAULT_APPEARANCE.backgroundMode, highContrast: samples.highContrast, colors: samples.colors() });
  assertFixedLog(confirmed.logs.at(samples.at).message, "log.appearance.theme.custom.applied");
  assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: RENDERER_OPERATION.themeCancelled }), true);
  assert.deepEqual(application.setAppearance({ expectedRevision: confirmed.appearanceRevision, value: structuredClone(confirmed.appearance) }), confirmed);
});
