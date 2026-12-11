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

test(messages.logText("test.settings.sqlite"), () => {
  const path = join(root, "settings.sqlite3");
  let database = openDatabase(path);
  let settings = createSettings(database);
  const legacy = { ...DEFAULT_APPEARANCE };
  delete legacy.playSplashGif;
  settings.write(APPEARANCE_STORAGE.key, legacy);
  assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
  assert.deepEqual(settings.readVersioned(definition), { version: fixtureSchema, revision: INITIAL_SETTING_REVISION, value: false });
  const stored = settings.writeVersioned(definition, INITIAL_SETTING_REVISION, true);
  assert.equal(stored.value, true);
  assert.throws(() => settings.writeVersioned(definition, INITIAL_SETTING_REVISION, false), errorId("error.settings.conflict"));
  assert.throws(() => settings.writeVersioned(definition, stored.revision, /** @type {never} */ ("invalid")), errorId("error.invalid.request"));
  database.exec(READ_ONLY_FIXTURE_SQL);
  assert.throws(() => settings.writeVersioned(definition, stored.revision, false), errorId("error.storage.settings"));
  database.close();
  database = openDatabase(path);
  settings = createSettings(database);
  assert.deepEqual(settings.readVersioned(definition), stored);
  assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
  database.close();
});

test(messages.logText("test.settings.application-state"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const service = createDesktopSettings(createSettings(database));
    let effective = false;
    let fail = false;
    let readFail = false;
    const failures = [];
    service.setFailureReporter((key, error, detail) => failures.push({ key, error, detail }));
    service.connect("alwaysOnTop", (value) => {
      if (fail) throw new ApplicationFailure({ id: "error.request.failed" }, "apply failure");

      effective = value;
      return effective;
    }, () => {
      if (readFail) throw new Error(messages.errorText("tooling.export.write_failed", "fixture", "read failure"));
      return effective;
    });
    const update = (value) => service.update({ key: "alwaysOnTop", expectedRevision: service.snapshot().alwaysOnTop.record.revision, value });
    const applied = await update(true);
    assert.deepEqual(applied.application, { stored: true, timing: "immediate", status: "applied", effective: true });
    fail = true;
    const failed = await update(false);
    assert.deepEqual(failed.application, {
      stored: false,
      timing: "immediate",
      status: "failed",
      effective: true,
      error: { id: "error.request.failed" }
    });
    readFail = true;
    await update(false);
    assert.match(failures.at(-1).detail, /apply failure/);
    assert.match(failures.at(-1).detail, /read failure/);
    const revision = service.snapshot().background.record.revision;
    const pending = await service.update({ key: "background", expectedRevision: revision, value: true });
    assert.deepEqual(pending.application, { stored: true, timing: "next-startup", status: "pending", effective: null });
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.desktop-storage"), async () => {
  const path = join(root, "desktop-preferences.sqlite3");
  let database = openDatabase(path);
  try {
    let settings = createDesktopSettings(createSettings(database));
    assert.equal(DESKTOP_SETTING_IDS.length, 20);
    assert.equal(new Set(DESKTOP_SETTING_IDS.map((key) => DESKTOP_SETTINGS[key].key)).size, 20);
    for (const key of DESKTOP_SETTING_IDS) {
      const { record } = settings.snapshot()[key];
      assert.equal(settings.get(key), record.value);
      assert.ok(isRequest("desktopSetting", {
        version: CONTRACT_VERSION,
        input: { key, expectedRevision: record.revision, value: record.value }
      }));
    }
    assert.equal(settings.get("confirmationStyle"), "application");
    settings.connect("confirmationStyle", (value) => value);
    await assert.rejects(() => settings.update({ key: "confirmationStyle", expectedRevision: INITIAL_SETTING_REVISION, value: "invalid" }), errorId("error.invalid.request"));
    const style = await settings.update({ key: "confirmationStyle", expectedRevision: INITIAL_SETTING_REVISION, value: "system" });
    assert.equal(style.application.effective, "system");

    let top = false;
    settings.connect("alwaysOnTop", (value) => {
      top = value;
      return top;
    }, () => top);
    const change = { key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true };
    const accepted = await settings.update(change);
    assert.equal(accepted.application.effective, true);
    assert.equal(accepted.application.status, "applied");
    await assert.rejects(() => settings.update(change), errorId("error.settings.conflict"));
    await assert.rejects(() => settings.update({ ...change, value: "invalid" }), errorId("error.invalid.request"));
    settings.connect("alwaysOnTop", () => {
      throw new ApplicationFailure({ id: "error.desktop.apply" });
    }, () => top);
    const failed = await settings.update({ ...change, expectedRevision: accepted.record.revision, value: false });
    assert.equal(failed.application.status, "failed");
    assert.equal(failed.application.stored, false);
    assert.equal(failed.application.effective, true);
    database.exec(READ_ONLY_FIXTURE_SQL);
    await assert.rejects(() => settings.update({ ...change, expectedRevision: failed.record.revision }), errorId("error.storage.settings"));
    assert.deepEqual(settings.snapshot().alwaysOnTop, failed);
    database.close();
    database = openDatabase(path);
    settings = createDesktopSettings(createSettings(database));
    assert.deepEqual(settings.snapshot().alwaysOnTop.record, failed.record);
    assert.equal(settings.get("confirmationStyle"), "system");
    assert.equal(settings.get("tray"), true);
    const prior = settings.snapshot().background.record.revision;
    await settings.update({ key: "background", expectedRevision: prior, value: true });
    settings.recordEffective("background", false, undefined, prior);
    assert.deepEqual(settings.snapshot().background.application, { stored: true, timing: "next-startup", status: "pending", effective: false });
  } finally {
    database.close();
  }
});
