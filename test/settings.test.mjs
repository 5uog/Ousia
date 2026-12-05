/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test, after } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { compileFunction } from "node:vm";
import ts from "typescript";
import { requirePath } from "../tooling/repository/src/paths.mjs";
import { MANIFEST_PATH } from "../tooling/repository/config/paths.mjs";

const root = mkdtempSync(join(tmpdir(), "ousia-settings-"));
after(() => rmSync(root, { recursive: true, force: true }));
const compilerOptions = { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true };
const load = createRequire(import.meta.url);

function emit(relative) {
  for (const entry of readdirSync(requirePath(relative), { withFileTypes: true })) {
    const path = `${relative}/${entry.name}`;
    if (entry.isDirectory()) emit(path);
    else if (/\.(?:ts|json)$/u.test(path)) {
      const output = join(root, path.replace(/\.ts$/u, ".js"));
      mkdirSync(dirname(output), { recursive: true });

      if (path.endsWith(".json")) copyFileSync(requirePath(path), output);
      else writeFileSync(output, ts.transpileModule(readFileSync(requirePath(path), "utf8"), { compilerOptions }).outputText);
    }
  }
}

for (const owner of ["config", "event-stream", "storage/database", "storage/settings", "app/startup"]) emit(`src/${owner}`);
copyFileSync(requirePath(MANIFEST_PATH), join(root, MANIFEST_PATH));
const { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY } = load(join(root, "src/config/ui/settings-categories.js"));
const { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } = load(join(root, "src/config/settings/desktop.js"));
const { SEARCH_TARGETS, isNavigationIntent } = load(join(root, "src/config/ui/navigation.js"));
const { CONTRACT_VERSION, IPC } = load(join(root, "src/config/ipc/channels.js"));
const { settingsMenuPlacement } = load(join(root, "src/config/ui/settings-menu.js"));
const { POPUP_LAYOUT } = load(join(root, "src/config/ui/popup.js"));
const { isRequest } = load(join(root, "src/config/ipc/validation.js"));
const { DEFAULT_APPEARANCE } = load(join(root, "src/config/settings/defaults.js"));
const { APPEARANCE_STORAGE } = load(join(root, "src/config/settings/appearance-definition.js"));
const { INITIAL_SETTING_REVISION } = load(join(root, "src/config/settings/definition.js"));
const { DEFAULT_ICON } = load(join(root, "src/config/settings/application-icon.js"));
const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));
const { ApplicationFailure } = load(join(root, "src/config/shared/messages/failure.js"));
const { translate } = load(join(root, "src/config/shared/messages/catalog.js"));

const composition = join(root, "src/app/startup/composition.js");
const compositionRequire = createRequire(composition);
const exports = {};
const iconFixture = {
  createApplicationIcons: () => ({
    snapshot: () => DEFAULT_ICON,
    preview: () => null,
    image: () => null
  })
};
compileFunction(readFileSync(composition, "utf8"), ["exports", "require"])(exports, (name) => name === "../icons/state" ? iconFixture : compositionRequire(name));
const { createApplication, createSettingApplication } = /** @type {typeof import("../src/app/startup/composition.js")} */ (exports);

const expectedCategories = ["general", "window", "interface", "theme", "application-icon", "splash", "operation", "regional", "notifications", "privacy", "performance", "storage", "backup", "logs", "updates", "debug"];
const invalidCategory = "unknown-category";
const fixtureVersion = "9.8.7";
const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

test("canonical hierarchy and navigation validation", () => {
  assert.deepEqual(SETTINGS_CATEGORIES.map(({ id }) => id), expectedCategories);
  assert.equal(DEFAULT_SETTINGS_CATEGORY, expectedCategories[0]);

  for (const category of SETTINGS_CATEGORIES) {
    assert.equal(new Set(category.sections.map(({ id }) => id)).size, category.sections.length);
    assert.ok(isNavigationIntent({ page: "settings", category: category.id }));
    assert.ok(isRequest("navigate", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: category.id }
    }));
    for (const language of ["en", "ja"]) {
      assert.notEqual(translate(language, { id: category.label }), translate(language, { id: "ui.unknown" }));
      for (const section of category.sections) assert.notEqual(translate(language, { id: section.label }), translate(language, { id: "ui.unknown" }));
    }
  }
  assert.equal(isNavigationIntent({ page: "settings", category: invalidCategory }), false);
  assert.equal(isNavigationIntent({ page: "jobs", category: DEFAULT_SETTINGS_CATEGORY }), false);
  assert.equal(isNavigationIntent({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, target: "unknown" }), false);
  assert.equal(Object.hasOwn(IPC, "settingsMenu"), false);
  assert.equal(isRequest("navigate", {
    version: CONTRACT_VERSION,
    input: { x: 0, y: 0 }
  }), false);
  assert.equal(isRequest("navigate", {
    version: CONTRACT_VERSION,
    input: { page: "settings", category: invalidCategory }
  }), false);
  const expectedSearch = ["jobs", "general", "theme", "window", "splash", "splash", "splash", "application-icon", "storage", "general", "logs"];
  assert.deepEqual(SEARCH_TARGETS.slice(0, expectedSearch.length).map((target) => target.category ?? target.page), expectedSearch);
  for (const key of DESKTOP_SETTING_IDS) assert.ok(SEARCH_TARGETS.some((target) => target.target === desktopSettingTarget(key) && "category" in target && target.category === DESKTOP_SETTINGS[key].location.category));
});

test("settings menu placement stays within the renderer viewport", () => {
  const { margin, gap } = POPUP_LAYOUT;
  const viewport = { width: 800, height: 600 };
  const menu = { width: 200, height: 400 };
  const anchor = { left: 260, right: 280, top: 100, bottom: 138 };
  assert.deepEqual(settingsMenuPlacement(anchor, viewport, menu), { left: 80, top: 138 + gap, maxHeight: 600 - 138 - margin - gap });

  const low = { left: 20, right: 40, top: 530, bottom: 568 };
  assert.deepEqual(settingsMenuPlacement(low, viewport, menu), { left: margin, top: 530 - gap - 400, maxHeight: 530 - margin - gap });

  const short = { width: 800, height: 300 };
  const clipped = settingsMenuPlacement(anchor, short, menu);
  assert.ok(clipped);
  assert.equal(clipped.top + clipped.maxHeight, short.height - margin);
  assert.equal(settingsMenuPlacement({ ...anchor, top: 600, bottom: 638 }, viewport, menu), null);
});

test("atomic category navigation preserves session selection and log read semantics", () => {
  const application = createApplication(fixtureVersion);
  application.setVisible(true);
  application.log({ id: "log.started" });
  const before = application.snapshot();
  assert.equal(before.unread, 1);

  for (const category of SETTINGS_CATEGORIES) {
    const previous = application.snapshot();
    const next = application.navigate({ page: "settings", category: category.id });
    assert.equal(next.page, "settings");
    assert.equal(next.settingsCategory, category.id);
    assert.equal(next.revision, previous.revision + Number(previous.settingsCategory !== category.id));
  }
  const selected = application.snapshot();
  assert.throws(() => application.navigate(/** @type {never} */ ({ page: "settings", category: invalidCategory })), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), selected);
  assert.equal(application.navigate("jobs").settingsCategory, selected.settingsCategory);
  assert.equal(application.navigate("settings").settingsCategory, selected.settingsCategory);
  assert.equal(application.navigate("logs").unread, 0);
  application.setVisible(false);
  application.log({ id: "log.started" });
  assert.equal(application.snapshot().unread, 1);
  application.setVisible(true);
  assert.equal(application.snapshot().unread, 0);
});

test("appearance writes reject stale and invalid requests and retain state on persistence failure", () => {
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

const fixtureKey = "test-setting";
const fixtureSchema = 1;
/** @param {unknown} value @returns {value is boolean} */
const validate = (value) => typeof value === "boolean";
/** @param {unknown} value @returns {import("../src/config/settings/definition.js").RestoredValue<boolean>} */
const restore = (value) => typeof value === "boolean" ? { ok: true, value } : { ok: false };
/** @type {import("../src/config/settings/definition.js").SettingDefinition<boolean>} */
const definition = {
  key: fixtureKey,
  defaultValue: false,
  validate,
  restore,
  version: fixtureSchema,
  location: { category: "window", section: "display" },
  timing: "immediate",
  earlyStartup: false,
  importable: true,
  resettable: true,
  migrate: (_version, value) => restore(value)
};

test("SQLite legacy restore, versioned write, conflict, failed write and reopening", () => {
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
  database.exec("PRAGMA query_only = ON");
  assert.throws(() => settings.writeVersioned(definition, stored.revision, false), errorId("error.storage.settings"));
  database.close();
  database = openDatabase(path);
  settings = createSettings(database);
  assert.deepEqual(settings.readVersioned(definition), stored);
  assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
  database.close();
});

test("application distinguishes accepted persisted values from effective values and failures", async () => {
  const database = openDatabase(":memory:");
  try {
    const settings = createSettings(database);
    let effective = false;
    let fail = false;
    const service = createSettingApplication(settings, definition, () => effective, (value) => {
      if (fail) throw new ApplicationFailure({ id: "error.request.failed" });
      effective = value;
      return effective;
    });
    const applied = await service.update(service.read().revision, true);
    assert.deepEqual(applied.application, { stored: true, timing: "immediate", status: "applied", effective: true });
    fail = true;
    const failed = await service.update(applied.record.revision, false);
    assert.deepEqual(failed.application, {
      stored: false,
      timing: "immediate",
      status: "failed",
      effective: true,
      error: { id: "error.request.failed" }
    });
    const deferred = createSettingApplication(settings, { ...definition, timing: "next-startup" }, () => effective, () => assert.fail());
    const pending = await deferred.update(failed.record.revision, false);
    assert.deepEqual(pending.application, { stored: false, timing: "next-startup", status: "pending", effective: true });
  } finally {
    database.close();
  }
});
