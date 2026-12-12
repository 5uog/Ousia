/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, createDesktopSettings, WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY } from "../../fixtures/settings/desktop.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, translate, diagnosticCatalogs, uiCatalogs, forbiddenLogSyntax, createEventStream, DIAGNOSTIC_LIMIT, desktopLogSubject, desktopLogValue, desktopValueMessage, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { assertNaturalLog } from "../../helpers/diagnostic-assertions.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";
import { operationLoggingCases as testData } from "../../fixtures/settings/diagnostics/operation-logging.fixture.mjs";

test(messages.logText("test.settings.desktop-logs"), async () => {
  const samples = testData.settingsDesktopLogs;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);

    preferences.connect(samples.connect, (value) => value);
    const initial = application.snapshot();
    const changed = await application.setDesktopSetting({ key: samples.key, expectedRevision: initial.desktopSettings.alwaysOnTop.record.revision, value: samples.value });

    assert.deepEqual(changed.logs.map(({ message }) => message.id), samples.expectedMap());
    assert.equal(changed.desktopSettings.alwaysOnTop.application.timing, DESKTOP_SETTINGS.alwaysOnTop.timing);
    assert.equal(changed.desktopSettings.alwaysOnTop.application.status, samples.expectedStatus);

    await preferences.applyStored(samples.applyStored);
    assert.deepEqual(application.desktopChanged().logs, changed.logs);

    const delayed = await application.setDesktopSetting({ key: samples.keyBackground, expectedRevision: initial.desktopSettings.background.record.revision, value: samples.value });
    assert.equal(delayed.logs.at(samples.at).message.id, samples.expectedId);
    assert.equal(delayed.desktopSettings.background.application.timing, DESKTOP_SETTINGS.background.timing);
    assert.equal(delayed.desktopSettings.background.application.status, samples.expectedStatusPending);

    preferences.recordEffective(samples.recordEffective, samples.disabledBackgroundState, undefined, initial.desktopSettings.background.record.revision);
    assert.deepEqual(application.desktopChanged().logs, delayed.logs);

    preferences.recordEffective(samples.recordEffective, samples.effectiveBackgroundEnabled, undefined, delayed.desktopSettings.background.record.revision);
    assert.equal(application.desktopChanged().logs.at(samples.at).message.id, samples.expectedIdLogDesktopApplied);

    const beforeFailure = application.snapshot();
    database.exec(READ_ONLY_FIXTURE_SQL);
    await assert.rejects(() => application.setDesktopSetting({ key: samples.keyBackground, expectedRevision: delayed.desktopSettings.background.record.revision, value: samples.valueDisabled }), errorId("error.storage.settings"));
    assert.deepEqual(application.snapshot().logs, beforeFailure.logs);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.log-localization"), async () => {
  const samples = testData.settingsLogLocalization;
  const informationalSettingLog = samples.informationalSettingLog();
  const incidentalQualification = samples.incidentalQualification();

  for (const language of LANGUAGES) {
    const catalog = diagnosticCatalogs[language];
    for (const [id, template] of Object.entries(catalog)) {
      if (!informationalSettingLog.test(id)) continue;

      assert.doesNotMatch(template, incidentalQualification);
      assert.match(template, samples.expectedTemplate());
    }
  }

  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    const size = samples.size();
    const fitted = samples.fitted();
    const displayIdentifier = samples.displayIdentifier;
    const cases = {
      confirmationStyle: samples.confirmationStyle(),
      confirmQuit: samples.confirmQuit(),
      windowFade: samples.windowFade(),
      restorePage: samples.restorePage(),
      startupPage: samples.startupPage(),
      login: samples.login(),
      background: samples.background(),
      alwaysOnTop: samples.alwaysOnTop(),
      startupFocus: samples.startupFocus(),
      startupState: samples.startupState(),
      tray: samples.tray(),
      opacity: [WINDOW_OPACITY_PERCENT.minimum, WINDOW_OPACITY_PERCENT.maximum],
      inactiveOpacity: [WINDOW_OPACITY_PERCENT.minimum, FOLLOW_ACTIVE_OPACITY],
      titleBar: samples.titleBar(),
      rememberPosition: samples.rememberPosition(),
      rememberSize: samples.rememberSize(),
      sizeLocked: samples.sizeLocked(),
      defaultSize: [size],
      display: [samples.display, samples.displayPrevious, displayIdentifier],
      closeBehavior: samples.closeBehavior()
    };
    assert.deepEqual(Object.keys(cases).sort(), [...DESKTOP_SETTING_IDS].sort());

    for (const key of DESKTOP_SETTING_IDS) {
      preferences.connect(key, (value) => value);
      for (const value of cases[key]) {
        const before = application.snapshot();
        const updated = await application.setDesktopSetting({ key, expectedRevision: before.desktopSettings[key].record.revision, value });
        const saved = updated.logs.slice(before.logs.length).find(({ message }) => message.id === "log.desktop.saved");
        assert.ok(saved);

        preferences.recordEffective(key, value, undefined, updated.desktopSettings[key].record.revision);
        const applied = application.desktopChanged().logs.at(samples.at);
        assert.equal(applied.message.id, samples.expectedId);
        for (const language of LANGUAGES) {
          const label = translate(language, desktopLogSubject(key));

          const renderedValue = translate(language, desktopLogValue(value, key));
          for (const entry of [saved, applied]) {
            const text = translate(language, entry.message);
            assert.ok(text.includes(label) && text.includes(renderedValue));
            assert.doesNotMatch(text, forbiddenLogSyntax);
            assert.notEqual(label, uiCatalogs[language]["ui.unknown"]);
            assert.notEqual(renderedValue, uiCatalogs[language]["ui.unknown"]);
            assert.equal(Object.hasOwn(entry.message.params, samples.internalRevisionKey), false);
          }
        }
      }
    }

    preferences.recordEffective(samples.recordEffective, fitted);
    const adjusted = application.desktopChanged().logs.at(samples.at).message;
    assert.equal(adjusted.id, samples.expectedIdLogDesktopAdjusted);
    assert.deepEqual(adjusted.params, { setting: desktopLogSubject(samples.desktopLogSubject), stored: desktopLogValue(size), effective: desktopLogValue(fitted) });
    for (const language of LANGUAGES) {
      const text = translate(language, adjusted);
      assert.ok(text.includes(translate(language, desktopLogSubject(samples.desktopLogSubject))));
      assert.ok(text.includes(translate(language, desktopLogValue(size))));
      assert.ok(text.includes(translate(language, desktopLogValue(fitted))));
      assert.equal(translate(language, desktopValueMessage(samples.desktopValueMessage)), uiCatalogs[language]["ui.desktop.display.previous"]);
    }
    assertNaturalLog(adjusted);

    const stream = createEventStream();
    const first = stream.append(adjusted);
    const equivalent = {
      id: adjusted.id,
      params: {
        effective: {
          params: { height: fitted.height, width: fitted.width },
          id: samples.id
        },
        stored: adjusted.params.stored,
        setting: adjusted.params.setting
      }
    };
    const repeated = stream.append(equivalent);
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.count, samples.expectedCount);
    assert.equal(stream.read().logs.length, 1);

    stream.append({
      ...adjusted,
      params: { ...adjusted.params, effective: desktopLogValue(size) }
    });
    assert.equal(stream.read().logs.length, samples.expectedLength);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.application-failure"), async () => {
  const samples = testData.settingsApplicationFailure;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    preferences.recordEffective(samples.recordEffective, samples.unavailableDisplayValue, samples.unsupportedDesktopError);
    const initial = application.desktopChanged();
    const initialFailure = initial.logs.at(samples.at).message;
    assert.equal(initialFailure.id, samples.expectedId);
    assert.deepEqual(initialFailure.params, { setting: desktopLogSubject(samples.desktopLogSubject) });
    assert.equal(initial.logs.at(samples.at).diagnostic, translate(DEFAULT_APPEARANCE.language, samples.unsupportedDesktopMessage()));
    assert.deepEqual(initial.logs.at(samples.at).diagnosticParts, [
      { text: initial.logs.at(samples.at).diagnostic, level: samples.level }
    ]);
    assertNaturalLog(initialFailure);
    assert.equal(initial.unread, 1);
    preferences.connect(samples.connect, () => {
      throw new ApplicationFailure(samples.applicationFailure());
    });
    const changed = await application.setDesktopSetting({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value });
    assert.equal(changed.desktopSettings.login.application.status, samples.expectedStatus);
    const changedFailure = changed.logs.at(samples.at).message;
    assert.equal(changedFailure.id, samples.expectedId);
    assert.deepEqual(changedFailure.params, { setting: desktopLogSubject(samples.desktopLogSubjectLogin) });
    assert.equal(changed.logs.at(samples.at).diagnostic, translate(DEFAULT_APPEARANCE.language, samples.unsupportedDesktopMessage()));
    assertNaturalLog(changedFailure);
    assert.equal(changed.logs.at(samples.precedingLogIndex).message.id, samples.expectedIdLogDesktopSaved);
    assert.deepEqual(changed.logs.at(samples.precedingLogIndex).message.params, { setting: desktopLogSubject(samples.desktopLogSubjectLogin), value: desktopLogValue(samples.desktopLogValue) });
    assert.ok(changed.unread >= 1);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.input }), true);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.inputArbitrary }), false);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.inputErrorDetail() }), true);
    assert.equal(isRequest(samples.isRequest, { version: CONTRACT_VERSION, input: samples.unrecognizedErrorWithDetail() }), false);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.diagnostic-aggregation"), () => {
  const samples = testData.settingsDiagnosticAggregation;
  const message = samples.message();
  const repeatCount = samples.repeatCount;

  for (const language of LANGUAGES) {
    const reason = translate(language, samples.recoveryDiagnosticMessage());
    const alternative = translate(language, samples.conflictDiagnosticMessage());
    const stream = createEventStream();
    const first = stream.append(message, samples.errorSeverity, reason, samples.appendFourth);

    for (let index = 1; index < repeatCount; index += 1) stream.append(message, samples.errorSeverity, reason, samples.appendFourth);

    const repeated = stream.read().logs.at(samples.at);
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.count, repeatCount);
    assert.equal(repeated.revision, repeatCount);
    assert.equal(stream.read().logRevision, repeatCount);
    assert.equal(stream.read().logs.length, 1);
    assert.equal(repeated.diagnostic, reason);
    assert.deepEqual(repeated.diagnosticParts, [
      { text: reason, level: samples.level }
    ]);

    stream.append(message, samples.warningSeverity, alternative, samples.appendFourth);
    stream.append(message, samples.errorSeverity, alternative, samples.appendFourth);
    const combined = stream.append(message, samples.errorSeverity, reason, samples.appendFourth);
    assert.equal(combined.id, first.id);
    assert.equal(combined.count, repeatCount + 3);
    assert.equal(combined.diagnostic, `${reason}\n${alternative}`);
    assert.deepEqual(combined.diagnosticParts, [
      { text: reason, level: samples.level },
      { text: `\n${alternative}`, level: samples.level }
    ]);
    assert.deepEqual(first.diagnosticParts, [
      { text: reason, level: samples.level }
    ]);

    const chunks = createEventStream();
    chunks.append(message, samples.warningSeverity, { chunk: reason }, samples.appendFourth);
    chunks.append(message, samples.warningSeverity, { chunk: reason }, samples.appendFourth);
    const withDiscrete = chunks.append(message, samples.errorSeverity, reason, samples.appendFourth);
    assert.equal(withDiscrete.diagnostic, `${reason}${reason}\n${reason}`);
    assert.equal(withDiscrete.diagnosticParts.length, samples.expectedLength);
    assert.equal(chunks.append(message, samples.errorSeverity, reason, samples.appendFourth).diagnostic, withDiscrete.diagnostic);

    const bounded = createEventStream();
    const oversized = reason.repeat(Math.ceil(DIAGNOSTIC_LIMIT / reason.length) + 1);
    const clipped = bounded.append(message, samples.warningSeverity, oversized, samples.appendFourth);
    assert.equal(clipped.diagnostic.length, DIAGNOSTIC_LIMIT);
    const upgraded = bounded.append(message, samples.errorSeverity, oversized, samples.appendFourth);
    assert.equal(upgraded.diagnostic, clipped.diagnostic);
    assert.equal(upgraded.diagnosticParts.length, 1);
    assert.equal(upgraded.diagnosticParts[0].level, samples.expectedLevel);
    assert.equal(bounded.append(message, samples.warningSeverity, oversized, samples.appendFourth).diagnosticParts[0].level, samples.expectedLevel);
    const afterClipping = bounded.append(message, samples.errorSeverity, alternative, samples.appendFourth);
    assert.equal(afterClipping.diagnostic, `\n${alternative}`);
    assert.equal(bounded.append(message, samples.errorSeverity, alternative, samples.appendFourth).diagnostic, afterClipping.diagnostic);
  }
});
