/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import messages from "../../../messages/src/catalog.cjs";
import { root } from "../fixtures/settings/runtime.fixture.mjs";
import { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, createDesktopSettings } from "../fixtures/settings/desktop.fixture.mjs";
import { CONTRACT_VERSION, isRequest } from "../fixtures/settings/ipc.fixture.mjs";
import { DEFAULT_APPEARANCE, APPEARANCE_STORAGE, INITIAL_SETTING_REVISION } from "../fixtures/settings/appearance.fixture.mjs";
import { openDatabase, createSettings, MEMORY_DATABASE, READ_ONLY_FIXTURE_SQL, fixtureSchema, definition } from "../fixtures/settings/persistence.fixture.mjs";
import { ApplicationFailure, errorId } from "../fixtures/settings/diagnostics.fixture.mjs";
import { persistenceCases as testData } from "../fixtures/settings/persistence.fixture.mjs";

test(messages.logText("test.settings.sqlite"), () => {
  const samples = testData.settingsSqlite;
  const path = join(root, samples.joinSecond);
  let database = openDatabase(path);
  let settings = createSettings(database);
  const legacy = { ...DEFAULT_APPEARANCE };
  delete legacy.playSplashGif;
  settings.write(APPEARANCE_STORAGE.key, legacy);
  assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
  assert.deepEqual(settings.readVersioned(definition), { version: fixtureSchema, revision: INITIAL_SETTING_REVISION, value: samples.value });
  const stored = settings.writeVersioned(definition, INITIAL_SETTING_REVISION, samples.writeVersionedThird);
  assert.equal(stored.value, true);
  assert.throws(() => settings.writeVersioned(definition, INITIAL_SETTING_REVISION, samples.writeVersionedThirdDisabled), errorId("error.settings.conflict"));
  assert.throws(() => settings.writeVersioned(definition, stored.revision, /** @type {never} */ (samples.writeVersioned)), errorId("error.invalid.request"));
  database.exec(READ_ONLY_FIXTURE_SQL);
  assert.throws(() => settings.writeVersioned(definition, stored.revision, samples.writeVersionedThirdDisabled), errorId("error.storage.settings"));
  database.close();
  database = openDatabase(path);
  settings = createSettings(database);
  assert.deepEqual(settings.readVersioned(definition), stored);
  assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
  database.close();
});

test(messages.logText("test.settings.application-state"), async () => {
  const samples = testData.settingsApplicationState;
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const service = createDesktopSettings(createSettings(database));
    let effective = false;
    let fail = false;
    let readFail = false;
    const failures = [];
    service.setFailureReporter((key, error, detail) => failures.push({ key, error, detail }));
    service.connect(samples.connect, (value) => {
      if (fail) throw new ApplicationFailure(samples.applicationFailure(), samples.applicationFailureSecond);

      effective = value;
      return effective;
    }, () => {
      if (readFail) throw new Error(messages.errorText("tooling.export.write_failed", samples.errorTextSecond, samples.errorTextThird));
      return effective;
    });
    const update = (value) => service.update({ key: samples.key, expectedRevision: service.snapshot().alwaysOnTop.record.revision, value });
    const applied = await update(samples.update);
    assert.deepEqual(applied.application, samples.expectedApplication());
    fail = true;
    const failed = await update(samples.updateDisabled);
    assert.deepEqual(failed.application, samples.expectedApplicationStoredTimingStatus());
    readFail = true;
    await update(samples.updateDisabled);
    assert.match(failures.at(samples.at).detail, samples.expectedDetail());
    assert.match(failures.at(samples.at).detail, samples.expectedDetail2());
    const revision = service.snapshot().background.record.revision;
    const pending = await service.update({ key: samples.keyBackground, expectedRevision: revision, value: samples.value });
    assert.deepEqual(pending.application, samples.expectedApplication2());
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.desktop-storage"), async () => {
  const samples = testData.settingsDesktopStorage;
  const path = join(root, samples.joinSecond);
  let database = openDatabase(path);
  try {
    let settings = createDesktopSettings(createSettings(database));
    assert.equal(DESKTOP_SETTING_IDS.length, samples.expectedLength);
    assert.equal(new Set(DESKTOP_SETTING_IDS.map((key) => DESKTOP_SETTINGS[key].key)).size, samples.expectedSize);
    for (const key of DESKTOP_SETTING_IDS) {
      const { record } = settings.snapshot()[key];
      assert.equal(settings.get(key), record.value);
      assert.ok(isRequest(samples.isRequest, {
        version: CONTRACT_VERSION,
        input: { key, expectedRevision: record.revision, value: record.value }
      }));
    }
    assert.equal(settings.get(samples.get), samples.expectedGet);
    settings.connect(samples.connect, (value) => value);
    await assert.rejects(() => settings.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.value }), errorId("error.invalid.request"));
    const style = await settings.update({ key: samples.key, expectedRevision: INITIAL_SETTING_REVISION, value: samples.valueSystem });
    assert.equal(style.application.effective, samples.expectedEffective);

    let top = false;
    settings.connect(samples.connectAlwaysOnTop, (value) => {
      top = value;
      return top;
    }, () => top);
    const change = { key: samples.keyAlwaysOnTop, expectedRevision: INITIAL_SETTING_REVISION, value: samples.valueEnabled };
    const accepted = await settings.update(change);
    assert.equal(accepted.application.effective, true);
    assert.equal(accepted.application.status, samples.expectedStatus);
    await assert.rejects(() => settings.update(change), errorId("error.settings.conflict"));
    await assert.rejects(() => settings.update({ ...change, value: samples.value }), errorId("error.invalid.request"));
    settings.connect(samples.connectAlwaysOnTop, () => {
      throw new ApplicationFailure(samples.applicationFailure());
    }, () => top);
    const failed = await settings.update({ ...change, expectedRevision: accepted.record.revision, value: samples.valueDisabled });
    assert.equal(failed.application.status, samples.expectedStatusFailed);
    assert.equal(failed.application.stored, false);
    assert.equal(failed.application.effective, true);
    database.exec(READ_ONLY_FIXTURE_SQL);
    await assert.rejects(() => settings.update({ ...change, expectedRevision: failed.record.revision }), errorId("error.storage.settings"));
    assert.deepEqual(settings.snapshot().alwaysOnTop, failed);
    database.close();
    database = openDatabase(path);
    settings = createDesktopSettings(createSettings(database));
    assert.deepEqual(settings.snapshot().alwaysOnTop.record, failed.record);
    assert.equal(settings.get(samples.get), samples.expectedGetSystem);
    assert.equal(settings.get(samples.getTray), true);
    const prior = settings.snapshot().background.record.revision;
    await settings.update({ key: samples.keyBackground, expectedRevision: prior, value: samples.valueEnabled });
    settings.recordEffective(samples.recordEffective, samples.recordEffectiveSecond, undefined, prior);
    assert.deepEqual(settings.snapshot().background.application, samples.expectedApplication());
  } finally {
    database.close();
  }
});
