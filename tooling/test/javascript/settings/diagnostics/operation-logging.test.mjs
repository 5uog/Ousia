/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../../messages/src/catalog.cjs";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, createDesktopSettings, WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY } from "../../fixtures/settings/desktop.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, INITIAL_SETTING_REVISION, LANGUAGES } from "../../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL } from "../../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, translate, diagnosticCatalogs, uiCatalogs, forbiddenLogSyntax, assertNaturalLog, createEventStream, DIAGNOSTIC_LIMIT, desktopLogSubject, desktopLogValue, desktopValueMessage, errorId } from "../../fixtures/settings/diagnostics.fixture.mjs";
import { createApplication, fixtureVersion } from "../../fixtures/settings/application.fixture.mjs";

test(messages.logText("test.settings.desktop-logs"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);

    preferences.connect("alwaysOnTop", (value) => value);
    const initial = application.snapshot();
    const changed = await application.setDesktopSetting({ key: "alwaysOnTop", expectedRevision: initial.desktopSettings.alwaysOnTop.record.revision, value: true });

    assert.deepEqual(changed.logs.map(({ message }) => message.id), ["log.desktop.saved", "log.desktop.applied"]);
    assert.equal(changed.desktopSettings.alwaysOnTop.application.timing, DESKTOP_SETTINGS.alwaysOnTop.timing);
    assert.equal(changed.desktopSettings.alwaysOnTop.application.status, "applied");

    await preferences.applyStored("alwaysOnTop");
    assert.deepEqual(application.desktopChanged().logs, changed.logs);

    const delayed = await application.setDesktopSetting({ key: "background", expectedRevision: initial.desktopSettings.background.record.revision, value: true });
    assert.equal(delayed.logs.at(-1).message.id, "log.desktop.saved");
    assert.equal(delayed.desktopSettings.background.application.timing, DESKTOP_SETTINGS.background.timing);
    assert.equal(delayed.desktopSettings.background.application.status, "pending");

    preferences.recordEffective("background", false, undefined, initial.desktopSettings.background.record.revision);
    assert.deepEqual(application.desktopChanged().logs, delayed.logs);

    preferences.recordEffective("background", true, undefined, delayed.desktopSettings.background.record.revision);
    assert.equal(application.desktopChanged().logs.at(-1).message.id, "log.desktop.applied");

    const beforeFailure = application.snapshot();
    database.exec(READ_ONLY_FIXTURE_SQL);
    await assert.rejects(() => application.setDesktopSetting({ key: "background", expectedRevision: delayed.desktopSettings.background.record.revision, value: false }), errorId("error.storage.settings"));
    assert.deepEqual(application.snapshot().logs, beforeFailure.logs);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.log-localization"), async () => {
  const informationalSettingLog = /^log\.(?:appearance\.|desktop\.(?:saved|applied|adjusted)$|splash\.(?:animated|static)$|window\.startup_state\.explicit_reveal$|app\.icon\.)/u;
  const incidentalQualification = /ただし|但し|次回(?:起動|表示|計算)時に|直ちに適用|\b(?:however|nevertheless|provided that|will be applied)\b/iu;

  for (const language of LANGUAGES) {
    const catalog = diagnosticCatalogs[language];
    for (const [id, template] of Object.entries(catalog)) {
      if (!informationalSettingLog.test(id)) continue;

      assert.doesNotMatch(template, incidentalQualification);
      assert.match(template, /^[^.。]+[.。]$/u);
    }
  }

  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    const size = { width: 1480, height: 1200 };
    const fitted = { width: 1201, height: 960 };
    const displayIdentifier = 42;
    const cases = {
      confirmationStyle: ["system", "application"],
      confirmQuit: [true, false],
      windowFade: [false, true],
      restorePage: [true, false],
      startupPage: ["jobs", "logs", "settings:theme"],
      login: [true, false],
      background: [true, false],
      alwaysOnTop: [true, false],
      startupFocus: [true, false],
      startupState: ["normal", "maximized", "minimized", "fullscreen"],
      tray: [true, false],
      opacity: [WINDOW_OPACITY_PERCENT.minimum, WINDOW_OPACITY_PERCENT.maximum],
      inactiveOpacity: [WINDOW_OPACITY_PERCENT.minimum, FOLLOW_ACTIVE_OPACITY],
      titleBar: ["system", "custom"],
      rememberPosition: [true, false],
      rememberSize: [true, false],
      sizeLocked: [true, false],
      defaultSize: [size],
      display: ["primary", "previous", displayIdentifier],
      closeBehavior: ["quit", "tray"]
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
        const applied = application.desktopChanged().logs.at(-1);
        assert.equal(applied.message.id, "log.desktop.applied");
        for (const language of LANGUAGES) {
          const label = translate(language, desktopLogSubject(key));

          const renderedValue = translate(language, desktopLogValue(value, key));
          for (const entry of [saved, applied]) {
            const text = translate(language, entry.message);
            assert.ok(text.includes(label) && text.includes(renderedValue));
            assert.doesNotMatch(text, forbiddenLogSyntax);
            assert.notEqual(label, uiCatalogs[language]["ui.unknown"]);
            assert.notEqual(renderedValue, uiCatalogs[language]["ui.unknown"]);
            assert.equal(Object.hasOwn(entry.message.params, "revision"), false);
          }
        }
      }
    }

    preferences.recordEffective("defaultSize", fitted);
    const adjusted = application.desktopChanged().logs.at(-1).message;
    assert.equal(adjusted.id, "log.desktop.adjusted");
    assert.deepEqual(adjusted.params, { setting: desktopLogSubject("defaultSize"), stored: desktopLogValue(size), effective: desktopLogValue(fitted) });
    for (const language of LANGUAGES) {
      const text = translate(language, adjusted);
      assert.ok(text.includes(translate(language, desktopLogSubject("defaultSize"))));
      assert.ok(text.includes(translate(language, desktopLogValue(size))));
      assert.ok(text.includes(translate(language, desktopLogValue(fitted))));
      assert.equal(translate(language, desktopValueMessage("previous")), uiCatalogs[language]["ui.desktop.display.previous"]);
    }
    assertNaturalLog(adjusted);

    const stream = createEventStream();
    const first = stream.append(adjusted);
    const equivalent = {
      id: adjusted.id,
      params: {
        effective: {
          params: { height: fitted.height, width: fitted.width },
          id: "ui.desktop.dimensions"
        },
        stored: adjusted.params.stored,
        setting: adjusted.params.setting
      }
    };
    const repeated = stream.append(equivalent);
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.count, 2);
    assert.equal(stream.read().logs.length, 1);

    stream.append({
      ...adjusted,
      params: { ...adjusted.params, effective: desktopLogValue(size) }
    });
    assert.equal(stream.read().logs.length, 2);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.application-failure"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    preferences.recordEffective("display", null, "error.desktop.unsupported");
    const initial = application.desktopChanged();
    const initialFailure = initial.logs.at(-1).message;
    assert.equal(initialFailure.id, "log.desktop.failed");
    assert.deepEqual(initialFailure.params, { setting: desktopLogSubject("display") });
    assert.equal(initial.logs.at(-1).diagnostic, translate(DEFAULT_APPEARANCE.language, { id: "error.desktop.unsupported" }));
    assert.deepEqual(initial.logs.at(-1).diagnosticParts, [
      { text: initial.logs.at(-1).diagnostic, level: "warning" }
    ]);
    assertNaturalLog(initialFailure);
    assert.equal(initial.unread, 1);
    preferences.connect("login", () => {
      throw new ApplicationFailure({ id: "error.desktop.unsupported" });
    });
    const changed = await application.setDesktopSetting({ key: "login", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(changed.desktopSettings.login.application.status, "failed");
    const changedFailure = changed.logs.at(-1).message;
    assert.equal(changedFailure.id, "log.desktop.failed");
    assert.deepEqual(changedFailure.params, { setting: desktopLogSubject("login") });
    assert.equal(changed.logs.at(-1).diagnostic, translate(DEFAULT_APPEARANCE.language, { id: "error.desktop.unsupported" }));
    assertNaturalLog(changedFailure);
    assert.equal(changed.logs.at(-2).message.id, "log.desktop.saved");
    assert.deepEqual(changed.logs.at(-2).message.params, { setting: desktopLogSubject("login"), value: desktopLogValue(true) });
    assert.ok(changed.unread >= 1);
    assert.equal(isRequest("reportClientFailure", { version: CONTRACT_VERSION, input: "error.app.icon.decode_failed" }), true);
    assert.equal(isRequest("reportClientFailure", { version: CONTRACT_VERSION, input: "arbitrary" }), false);
    assert.equal(isRequest("reportClientFailure", {
      version: CONTRACT_VERSION,
      input: { error: null, detail: "fixture" }
    }), true);
    assert.equal(isRequest("reportClientFailure", {
      version: CONTRACT_VERSION,
      input: { error: "arbitrary", detail: "fixture" }
    }), false);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.diagnostic-aggregation"), () => {
  const message = {
    id: "log.settings.operation.failed",
    params: {
      operation: { id: "ui.log.operation.appearance" }
    }
  };
  const repeatCount = 6;

  for (const language of LANGUAGES) {
    const reason = translate(language, { id: "error.desktop.recovery" });
    const alternative = translate(language, { id: "error.settings.conflict" });
    const stream = createEventStream();
    const first = stream.append(message, "error", reason, "ipc");

    for (let index = 1; index < repeatCount; index += 1) stream.append(message, "error", reason, "ipc");

    const repeated = stream.read().logs.at(-1);
    assert.equal(repeated.id, first.id);
    assert.equal(repeated.count, repeatCount);
    assert.equal(repeated.revision, repeatCount);
    assert.equal(stream.read().logRevision, repeatCount);
    assert.equal(stream.read().logs.length, 1);
    assert.equal(repeated.diagnostic, reason);
    assert.deepEqual(repeated.diagnosticParts, [
      { text: reason, level: "error" }
    ]);

    stream.append(message, "warning", alternative, "ipc");
    stream.append(message, "error", alternative, "ipc");
    const combined = stream.append(message, "error", reason, "ipc");
    assert.equal(combined.id, first.id);
    assert.equal(combined.count, repeatCount + 3);
    assert.equal(combined.diagnostic, `${reason}\n${alternative}`);
    assert.deepEqual(combined.diagnosticParts, [
      { text: reason, level: "error" },
      { text: `\n${alternative}`, level: "error" }
    ]);
    assert.deepEqual(first.diagnosticParts, [
      { text: reason, level: "error" }
    ]);

    const chunks = createEventStream();
    chunks.append(message, "warning", { chunk: reason }, "ipc");
    chunks.append(message, "warning", { chunk: reason }, "ipc");
    const withDiscrete = chunks.append(message, "error", reason, "ipc");
    assert.equal(withDiscrete.diagnostic, `${reason}${reason}\n${reason}`);
    assert.equal(withDiscrete.diagnosticParts.length, 3);
    assert.equal(chunks.append(message, "error", reason, "ipc").diagnostic, withDiscrete.diagnostic);

    const bounded = createEventStream();
    const oversized = reason.repeat(Math.ceil(DIAGNOSTIC_LIMIT / reason.length) + 1);
    const clipped = bounded.append(message, "warning", oversized, "ipc");
    assert.equal(clipped.diagnostic.length, DIAGNOSTIC_LIMIT);
    const upgraded = bounded.append(message, "error", oversized, "ipc");
    assert.equal(upgraded.diagnostic, clipped.diagnostic);
    assert.equal(upgraded.diagnosticParts.length, 1);
    assert.equal(upgraded.diagnosticParts[0].level, "error");
    assert.equal(bounded.append(message, "warning", oversized, "ipc").diagnosticParts[0].level, "error");
    const afterClipping = bounded.append(message, "error", alternative, "ipc");
    assert.equal(afterClipping.diagnostic, `\n${alternative}`);
    assert.equal(bounded.append(message, "error", alternative, "ipc").diagnostic, afterClipping.diagnostic);
  }
});
