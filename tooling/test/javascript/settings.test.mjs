/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { EventEmitter } from "node:events";
import { createHash, generateKeyPairSync, sign } from "node:crypto";
import { test, after } from "node:test";
import { mkdtempSync, readdirSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, cpSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { compileFunction } from "node:vm";
import ts from "typescript";
import messages from "../../messages/src/catalog.cjs";
import { requirePath } from "../../repository/src/paths.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";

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

for (const owner of ["config", "event-stream", "storage", "app/startup", "app/lifecycle", "app/ipc", "jobs"]) emit(`src/${owner}`);
copyFileSync(requirePath(MANIFEST_PATH), join(root, MANIFEST_PATH));
const { SETTINGS_CATEGORIES, DEFAULT_SETTINGS_CATEGORY } = load(join(root, "src/config/ui/navigation/settings-categories.js"));
const { DESKTOP_SETTINGS, DESKTOP_SETTING_IDS, desktopSettingTarget } = load(join(root, "src/config/settings/desktop/desktop.js"));
const { SEARCH_TARGETS, isNavigationIntent } = load(join(root, "src/config/ui/navigation/navigation.js"));
const { RENDERER_OPERATION } = load(join(root, "src/config/ipc/operations/renderer-operation.js"));
const { CONTRACT_VERSION, IPC, SPLASH_IPC, SPLASH_PRESENTATION } = load(join(root, "src/config/ipc/channels.js"));
const { settingsMenuPlacement } = load(join(root, "src/config/ui/navigation/settings-menu.js"));
const { POPUP_LAYOUT } = load(join(root, "src/config/ui/presentation/popup.js"));
const { isRequest } = load(join(root, "src/config/ipc/validation.js"));
const { isErrorId } = load(join(root, "src/config/jobs/validation.js"));
const { gainTone } = load(join(root, "src/config/ui/projection.js"));
const { THEME_COLOR_ROLES, isThemeColors, themeContrast } = load(join(root, "src/config/settings/theme/theme-colors.js"));
const { DEFAULT_CUSTOM_THEME, isCustomTheme, sameCustomTheme } = load(join(root, "src/config/settings/theme/custom-theme.js"));
const { DEFAULT_THEME_SCHEDULE, isThemeSchedule, scheduledTheme } = load(join(root, "src/config/settings/theme/theme-schedule.js"));
const { resolveTheme } = load(join(root, "src/config/settings/theme/theme.js"));
const { DEFAULT_APPEARANCE, restoreAppearance } = load(join(root, "src/config/settings/appearance/defaults.js"));
const { APPEARANCE_STORAGE } = load(join(root, "src/config/settings/appearance/appearance-definition.js"));
const { INITIAL_SETTING_REVISION } = load(join(root, "src/config/settings/definition.js"));
const { DEFAULT_ICON, GIF_MIME, ICON_CROP, GIF_STRUCTURE, GIF_TRANSFER_CHUNK_BYTES } = load(join(root, "src/config/settings/image/application-icon.js"));
const { openDatabase } = load(join(root, "src/storage/database/connection.js"));
const { createSettings } = load(join(root, "src/storage/settings/values.js"));
const { ApplicationFailure, diagnosticOf } = /** @type {typeof import("../../../src/config/shared/messages/failure.js")} */ (load(join(root, "src/config/shared/messages/failure.js")));
const { failureDiagnostic, translate } = load(join(root, "src/config/shared/messages/catalog.js"));
const { LANGUAGES, SPLASH_DURATION } = load(join(root, "src/config/settings/appearance/appearance.js"));
const diagnosticCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/shared/messages/data/diagnostic-${language}.json`))]));
const uiCatalogs = Object.fromEntries(LANGUAGES.map((language) => [language, load(join(root, `src/config/ui/data/ui-${language}.json`))]));
const forbiddenLogSyntax = /[{}"「」『』“”：:]|\b(?:true|false|revision|next-startup|defaultSize|alwaysOnTop)\b|版/u;

function assertNaturalLog(message) {
  for (const language of LANGUAGES) {
    const text = translate(language, message);
    assert.notEqual(text, uiCatalogs[language]["ui.unknown"]);
    assert.doesNotMatch(text, forbiddenLogSyntax);
  }
}

function assertFixedLog(message, expectedId) {
  assert.equal(message.id, expectedId);
  assert.equal(message.params, undefined);
  for (const language of LANGUAGES) assert.equal(translate(language, message), diagnosticCatalogs[language][expectedId]);

  assertNaturalLog(message);
}

const { createEventStream } = load(join(root, "src/event-stream/stream.js"));
const { DIAGNOSTIC_LIMIT } = load(join(root, "src/config/event-stream/logging.js"));
const { desktopLogSubject, desktopLogValue, desktopValueMessage } = load(join(root, "src/config/settings/desktop/desktop-label.js"));

const composition = join(root, "src/app/startup/composition.js");
const compositionRequire = createRequire(composition);
const exports = {};
const iconFixture = {
  createApplicationIcons: () => {
    let state = { ...DEFAULT_ICON };
    let preview = null;
    return {
      snapshot: () => state,
      preview: () => preview,
      image: () => null,
      change(command) {
        if (command.action === "select") {
          if (command.selection === state.selection) return false;

          state = { ...state, selection: command.selection };
        } else {
          const customRevision = state.customRevision + 1;
          state = { selection: "custom", customRevision };
          preview = { animation: command.animation };
        }

        return true;
      }
    };
  }
};
compileFunction(readFileSync(composition, "utf8"), ["exports", "require"])(exports, (name) => name === "../icons/state" ? iconFixture : compositionRequire(name));
const { createApplication, createSettingApplication } = /** @type {typeof import("../../../src/app/startup/composition.js")} */ (exports);

const expectedCategories = ["general", "window", "interface", "theme", "application-icon", "splash", "operation", "regional", "notifications", "privacy", "performance", "storage", "backup", "logs", "updates", "debug"];
const invalidCategory = "unknown-category";
const fixtureVersion = "9.8.7";
const MEMORY_DATABASE = ":memory:";
const READ_ONLY_FIXTURE_SQL = "PRAGMA query_only = ON";
const errorId = (id) => (error) => error instanceof ApplicationFailure && error.error.id === id;

test(messages.logText("test.settings.hierarchy"), () => {
  assert.deepEqual(SETTINGS_CATEGORIES.map(({ id }) => id), expectedCategories);
  assert.equal(DEFAULT_SETTINGS_CATEGORY, expectedCategories[0]);

  for (const category of SETTINGS_CATEGORIES) {
    assert.equal(new Set(category.sections.map(({ id }) => id)).size, category.sections.length);
    assert.ok(isNavigationIntent({ page: "settings", category: category.id }));
    assert.ok(isRequest("navigate", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: category.id }
    }));
    for (const language of LANGUAGES) {
      assert.notEqual(translate(language, { id: category.label }), translate(language, { id: "ui.unknown" }));
      for (const section of category.sections) assert.notEqual(translate(language, { id: section.label }), translate(language, { id: "ui.unknown" }));
    }
  }

  assert.equal(isNavigationIntent({ page: "settings", category: invalidCategory }), false);
  assert.equal(isNavigationIntent({ page: "jobs", category: DEFAULT_SETTINGS_CATEGORY }), false);
  assert.equal(isNavigationIntent({ page: "settings", category: DEFAULT_SETTINGS_CATEGORY, target: "unknown" }), false);
  assert.equal(Object.hasOwn(IPC, "settingsMenu"), false);
  for (const action of Object.values(RENDERER_OPERATION)) {
    assert.equal(isRequest("reportRendererOperation", { version: CONTRACT_VERSION, input: action }), true);
  }
  for (const input of [
    null,
    "arbitrary",
    { id: "log.started" },
    { level: "error" }
  ]) {
    assert.equal(isRequest("reportRendererOperation", { version: CONTRACT_VERSION, input }), false);
  }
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

test(messages.logText("test.settings.menu-placement"), () => {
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

test(messages.logText("test.settings.navigation"), () => {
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
    const changed = previous.settingsCategory !== category.id;
    assert.equal(next.revision, previous.revision + Number(changed));
    assert.deepEqual(next.logs, previous.logs);
    assert.equal(next.logRevision, previous.logRevision);
    assert.equal(next.unread, previous.unread);
  }
  const selected = application.snapshot();
  assert.throws(() => application.navigate(/** @type {never} */ ({ page: "settings", category: invalidCategory })), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), selected);
  assert.equal(application.navigate("jobs").settingsCategory, selected.settingsCategory);
  assert.equal(application.navigate("settings").settingsCategory, selected.settingsCategory);
  assert.equal(application.navigate("logs").unread, 0);
  for (const category of SETTINGS_CATEGORIES) {
    const read = application.snapshot();
    assert.equal(application.navigate({ page: "settings", category: category.id }).unread, 0);
    assert.equal(application.navigate("jobs").unread, 0);
    const returned = application.navigate("logs");
    assert.equal(returned.unread, 0);
    assert.equal(returned.logRevision, read.logRevision);
    assert.deepEqual(returned.logs, read.logs);
  }

  application.setVisible(false);
  application.log({ id: "log.started" });
  assert.equal(application.snapshot().unread, 1);
  application.setVisible(true);
  assert.equal(application.snapshot().unread, 0);
});

test(messages.logText("test.settings.appearance-projection"), () => {
  const application = createApplication(fixtureVersion);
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
  const initial = application.snapshot();
  const applied = application.confirmAppearance(observe(initial));
  assert.deepEqual(applied.logs.map(({ message }) => message.id), ["log.appearance.language.applied.en", "log.appearance.theme.applied.dark"]);
  assert.deepEqual(application.confirmAppearance(observe(initial)), applied);

  const changed = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...DEFAULT_APPEARANCE, theme: "light" }
  });
  assert.deepEqual(application.confirmAppearance(observe(initial)), changed);
  const confirmed = application.confirmAppearance(observe(changed));
  assertFixedLog(confirmed.logs.at(-1).message, "log.appearance.theme.applied.light");

  const japanese = application.setAppearance({
    expectedRevision: confirmed.appearanceRevision,
    value: { ...confirmed.appearance, language: "ja" }
  });
  const projected = application.confirmAppearance(observe(japanese));
  assertFixedLog(projected.logs.at(-1).message, "log.appearance.language.applied.ja");
  assert.deepEqual(application.confirmAppearance(observe(japanese)), projected);
  assert.equal(isRequest("appearanceApplied", { version: CONTRACT_VERSION, input: observe(changed) }), true);
  assert.equal(isRequest("appearanceApplied", {
    version: CONTRACT_VERSION,
    input: { revision: changed.appearanceRevision }
  }), false);
});

test(messages.logText("test.settings.icon-logs"), () => {
  const application = createApplication(fixtureVersion);
  const staticImage = { action: /** @type {const} */ ("save"), pngDataUrl: "", animation: null };
  const still = application.setApplicationIcon(staticImage).logs.at(-1).message;
  assertFixedLog(still, "log.app.icon.edit.saved.static");
  const repeated = application.setApplicationIcon(staticImage).logs.at(-1);
  assert.equal(repeated.count, 2);
  assert.equal(repeated.message.params, undefined);

  const selected = application.setApplicationIcon({ action: "select", selection: "default" });
  assertFixedLog(selected.logs.at(-1).message, "log.app.icon.selection.saved.default");
  assert.deepEqual(application.setApplicationIcon({ action: "select", selection: "default" }), selected);
  const custom = application.setApplicationIcon({ action: "select", selection: "custom" });
  assertFixedLog(custom.logs.at(-1).message, "log.app.icon.selection.saved.custom");

  for (const playSidebar of [true, false]) {
    const command = {
      ...staticImage,
      animation: { playSidebar }
    };
    const message = application.setApplicationIcon(/** @type {never} */ (command)).logs.at(-1).message;
    assertFixedLog(message, `log.app.icon.edit.saved.gif.sidebar.${playSidebar ? "enabled" : "disabled"}`);
  }
});

test(messages.logText("test.settings.appearance-storage"), () => {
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
/** @param {unknown} value @returns {import("../../../src/config/settings/definition.js").RestoredValue<boolean>} */
const restore = (value) => typeof value === "boolean" ? { ok: true, value } : { ok: false };
/** @type {import("../../../src/config/settings/definition.js").SettingDefinition<boolean>} */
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

const { createDesktopSettings } = load(join(root, "src/app/startup/settings/desktop-settings.js"));
const { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay } = load(join(root, "src/config/settings/desktop/window-geometry.js"));
const { WINDOW, TOPMOST_CONFIRMATION, SPLASH } = load(join(root, "src/config/app/desktop/window.js"));
const { WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, opacityFraction } = load(join(root, "src/config/app/desktop/window.js"));
const { createWindowOpacity, connectWindowOpacity } = load(join(root, "src/app/lifecycle/windows/presentation/opacity.js"));
const { createWindowTopmost } = load(join(root, "src/app/lifecycle/windows/state/topmost.js"));
const { createWindowSizeLock } = load(join(root, "src/app/lifecycle/windows/state/size-lock.js"));
const { createLinuxLogin } = load(join(root, "src/app/lifecycle/login/linux-login.js"));
const { LOGIN_ENTRY, loginEntry, desktopEntryExec } = load(join(root, "src/config/app/desktop/login.js"));
const { PRODUCT } = load(join(root, "src/config/app/paths.js"));
const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
const { applyStartupWindowState } = load(join(root, "src/app/lifecycle/windows/state/startup-state.js"));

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

test(messages.logText("test.settings.geometry"), () => {
  const primary = {
    id: 1,
    label: "Primary",
    scaleFactor: 1,
    workArea: { x: 0, y: 0, width: 1920, height: 1080 }
  };
  const secondary = {
    id: 2,
    label: "Secondary",
    scaleFactor: 2,
    workArea: { x: -1600, y: -200, width: 1600, height: 1000 }
  };
  const size = { width: WINDOW.width, height: WINDOW.height };
  const displays = [primary, secondary];
  assert.equal(resolveDisplay("previous", secondary.id, primary, displays), secondary);
  assert.equal(resolveDisplay("primary", secondary.id, primary, displays), primary);
  assert.equal(resolveDisplay(secondary.id, null, primary, [primary]), primary);
  assert.deepEqual(fitWindowGeometry(secondary.workArea, size, { x: -2000, y: 200 }), { x: -1600, y: -160, ...size, minWidth: WINDOW.minWidth, minHeight: WINDOW.minHeight });
  const small = { x: 0, y: 0, width: 800, height: 600 };
  assert.deepEqual(fitWindowGeometry(small, size, null), { ...small, minWidth: small.width, minHeight: small.height });
  assert.deepEqual(WINDOW_GEOMETRY.restore({
    position: { x: -20, y: 30 }
  }), {
    ok: true,
    value: {
      position: { x: -20, y: 30 },
      size: null,
      displayId: null
    }
  });
});

test(messages.logText("test.settings.linux-login"), () => {
  const home = join(root, "login-home");
  const oldPath = join(home, `Old ${PRODUCT.name}.AppImage`);
  const newPath = join(home, `New ${PRODUCT.name}.AppImage`);
  const directory = join(home, LOGIN_ENTRY.defaultConfigDirectory, LOGIN_ENTRY.autostartDirectory);
  const file = join(directory, LOGIN_ENTRY.file);
  const system = join(home, "system");
  const previous = createLinuxLogin(home, undefined, oldPath, system);
  assert.equal(previous.read(), false);
  assert.equal(previous.write(true), true);
  assert.equal(readFileSync(file, "utf8"), loginEntry(oldPath, true));
  const relocated = createLinuxLogin(home, undefined, newPath, system);
  assert.equal(relocated.read(), null);
  assert.equal(relocated.reconcile(true), true);
  assert.equal(readFileSync(file, "utf8"), loginEntry(newPath, true));
  assert.equal(relocated.write(false), false);
  assert.equal(relocated.reconcile(true), false);
  const foreign = "[Desktop Entry]\nType=Application\n";
  writeFileSync(file, foreign);
  assert.throws(() => relocated.write(true), errorId("error.desktop.login.conflict"));
  assert.equal(readFileSync(file, "utf8"), foreign);
  assert.equal(desktopEntryExec(`/tmp/100% ${PRODUCT.name}.AppImage`), `"/tmp/100%% ${PRODUCT.name}.AppImage"`);
});

test(messages.logText("test.settings.startup-state"), async () => {
  class WindowFixture extends EventEmitter {
    state = "normal";
    destroyed = false;
    isDestroyed() {
      return this.destroyed;
    }
    isFullScreen() {
      return this.state === "fullscreen";
    }
    isMaximized() {
      return this.state === "maximized";
    }
    isMinimized() {
      return this.state === "minimized";
    }
    maximize() {
      this.state = "maximized";
      this.emit("maximize");
    }
    minimize() {
      this.state = "minimized";
      this.emit("minimize");
    }
    restore() {
      this.state = "normal";
      this.emit("restore");
    }
    setFullScreen(value) {
      setImmediate(() => {
        this.state = value ? "fullscreen" : "normal";
        this.emit(value ? "enter-full-screen" : "leave-full-screen");
      });
    }
  }

  const window = new WindowFixture();
  assert.equal(await applyStartupWindowState(window, "maximized"), "maximized");
  assert.equal(await applyStartupWindowState(window, "minimized"), "minimized");
  assert.equal(await applyStartupWindowState(window, "normal"), "normal");
  const fullscreen = applyStartupWindowState(window, "fullscreen");
  assert.equal(window.isFullScreen(), false);
  assert.equal(await fullscreen, "fullscreen");
  assert.equal(await applyStartupWindowState(window, "normal"), "normal");
  window.destroyed = true;
  assert.equal(await applyStartupWindowState(window, "fullscreen"), null);
});

/** @param {string} relative @param {Record<string, unknown>} substitutions */
function injected(relative, substitutions) {
  const filename = join(root, relative);
  const require = createRequire(filename);
  const moduleExports = {};
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require", "__dirname"])(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), dirname(filename));
  return /** @type {ReturnType<typeof load>} */ (moduleExports);
}

test(messages.logText("test.settings.windows-login"), () => {
  const executable = `C:\\Program Files\\${PRODUCT.name}\\${PRODUCT.name}.exe`;
  const quoted = `"${executable}"`;
  const entry = {
    name: PRODUCT.appId,
    path: executable,
    scope: "user",
    args: [],
    enabled: true
  };
  let items = [];
  let writes = 0;
  let packaged = true;
  const app = {
    get isPackaged() {
      return packaged;
    },
    getPath: () => executable,
    getLoginItemSettings(options) {
      assert.equal(options.path, quoted);
      assert.deepEqual(options.args, []);
      return { openAtLogin: false, executableWillLaunchAtLogin: items.some((item) => item.enabled), launchItems: items };
    },
    setLoginItemSettings(options) {
      assert.equal(options.path, quoted);
      assert.equal(options.name, PRODUCT.appId);
      assert.deepEqual(options.args, []);

      writes += 1;
      items = options.openAtLogin ? [
        { ...entry }
      ] : [];
    }
  };
  const { createLoginRegistration } = injected("src/app/lifecycle/login/login.js", {
    electron: { app },
    "node:process": {
      platform: DESKTOP_PLATFORMS.windows,
      env: {}
    },
    "node:fs": {
      existsSync: (path) => path === executable
    }
  });
  const login = createLoginRegistration();

  assert.equal(login.available(), true);
  assert.equal(login.read(), false);
  assert.equal(login.write(true), true);
  assert.equal(login.reconcile(true), true);
  items = [
    { ...entry, name: entry.name.toUpperCase(), path: executable.toUpperCase() }
  ];
  assert.equal(login.read(), true);

  items = [
    { ...entry, enabled: false }
  ];
  assert.equal(login.reconcile(true), false);
  assert.equal(writes, 1);

  for (const unrelated of [
    { ...entry, scope: "machine" },
    { ...entry, name: "other-entry" },
    {
      ...entry,
      args: ["--other-mode"]
    },
    { ...entry, path: `C:\\Other\\${PRODUCT.name}.exe` }
  ]) {
    items = [unrelated];
    assert.equal(login.read(), false);
  }

  items = [
    { ...entry }
  ];
  assert.equal(login.write(false), false);
  assert.equal(writes, 2);

  packaged = false;
  assert.equal(login.available(), false);
  assert.equal(login.read(), null);
  assert.throws(() => login.write(true), errorId("error.desktop.unsupported"));
  assert.equal(writes, 2);
});

test(messages.logText("test.settings.splash-placement"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const primary = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      bounds: { x: 0, y: 0, width: 1920, height: 1080 },
      workArea: { x: 0, y: 0, width: 1920, height: 1040 }
    };
    const secondary = {
      id: 2,
      label: "Secondary",
      scaleFactor: 1.5,
      bounds: { x: -1700, y: -100, width: 1700, height: 1200 },
      workArea: { x: -1700, y: -100, width: 1700, height: 1160 }
    };
    let connected = [primary, secondary];
    let positioning = true;
    const screen = {
      getPrimaryDisplay: () => primary,
      getAllDisplays: () => connected,
      getDisplayMatching: (area) => connected.includes(secondary) && area.x < 0 ? secondary : primary
    };
    const platform = {
      canPositionWindow: () => positioning
    };
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: { screen },
      "./platform": platform
    });
    const handlers = new Map();
    /** @type {() => import("../../../src/config/ipc/contract.js").SplashPresentation | Promise<import("../../../src/config/ipc/contract.js").SplashPresentation>} */
    let inspectSplash = () => SPLASH_PRESENTATION.static;
    const ipcMain = Object.assign(new EventEmitter(), {
      handle(channel, handler) {
        handlers.set(channel, handler);
      },
      removeHandler(channel) {
        handlers.delete(channel);
      }
    });

    class SplashWindow extends EventEmitter {
      webContents = Object.assign(new EventEmitter(), {
        send: () => undefined,
        isDestroyed: () => false
      });
      moves = 0;
      constructor(options) {
        super();
        this.options = options;
        this.position = [options.x, options.y];
      }
      isDestroyed() {
        return false;
      }
      getBounds() {
        return { x: this.position[0], y: this.position[1], width: this.options.width, height: this.options.height };
      }
      setSize(width, height) {
        this.options = { ...this.options, width, height };
      }
      getPosition() {
        return this.position;
      }
      setPosition(x, y) {
        this.position = [x, y];
        this.moves += 1;
      }
      setOpacity() {}
      showInactive() {}
      show() {}
      async loadFile() {
        this.emit("ready-to-show");
        ipcMain.emit(SPLASH_IPC.ready, {}, await inspectSplash(), false);
      }
    }

    const delays = [];
    const { showSplash, positionSplash } = injected("src/app/lifecycle/windows/startup/splash.js", {
      electron: { screen, ipcMain, BrowserWindow: SplashWindow },
      "../state/platform": platform,
      "../security": {
        protectWindow: () => undefined
      },
      "../../../ipc/sender": {
        trustedSender: () => true
      },
      "../presentation/system-motion": {
        nativeMotionScale: () => 1
      },
      "../presentation/animation": {
        delay: async (milliseconds) => {
          delays.push(milliseconds);
        },
        fade: async () => undefined
      }
    });
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const updateDisplay = (value) => preferences.update({ key: "display", value, expectedRevision: preferences.snapshot().display.record.revision });
    const geometry = createWindowGeometry(settings, preferences);
    const resizedIcon = {
      toDataURL: () => "data:image/png;base64,"
    };
    const icon = {
      resize: () => resizedIcon
    };
    const minimumSeconds = DEFAULT_APPEARANCE.splashMinimumSeconds;
    const centerPrimary = [810, 370];
    const centerSecondary = [-1000, 330];

    await updateDisplay(secondary.id);
    const selected = geometry.initialOptions();
    assert.equal(selected.display.id, secondary.id);
    const splash = await showSplash(icon, minimumSeconds, selected.display.workArea);
    assert.equal(splash.presentation, SPLASH_PRESENTATION.static);
    assert.deepEqual(delays, [minimumSeconds * SPLASH_DURATION.millisecondsPerSecond]);
    await splash.minimumElapsed;
    assert.equal(splash.gifRequested, false);
    assert.deepEqual(splash.window.getPosition(), centerSecondary);
    assert.equal(splash.window.options.width, SPLASH.size);
    assert.equal(splash.window.options.height, SPLASH.size);

    positionSplash(splash.window, selected.display.workArea);
    assert.equal(splash.window.moves, 0);
    positionSplash(splash.window, primary.workArea);
    assert.deepEqual(splash.window.getPosition(), centerPrimary);
    assert.equal(splash.window.moves, 1);

    settings.writeTyped(WINDOW_GEOMETRY, { position: null, size: null, displayId: secondary.id });
    await updateDisplay("previous");
    const previous = createWindowGeometry(settings, preferences);
    assert.equal(previous.initialOptions().display.id, secondary.id);
    positionSplash(splash.window, previous.initialOptions().display.workArea);
    assert.deepEqual(splash.window.getPosition(), centerSecondary);

    connected = [primary];
    assert.equal(previous.initialOptions().display.id, primary.id);
    positionSplash(splash.window, previous.initialOptions().display.workArea);
    assert.deepEqual(splash.window.getPosition(), centerPrimary);

    positioning = false;
    const unmanaged = await showSplash(icon, minimumSeconds, primary.workArea);
    assert.equal(Object.hasOwn(unmanaged.window.options, "x"), false);
    assert.equal(Object.hasOwn(unmanaged.window.options, "y"), false);
    positionSplash(unmanaged.window, secondary.workArea);
    assert.equal(unmanaged.window.moves, 0);
    assert.equal(handlers.size, 0);

    const { inspectGif } = load(join(root, "src/config/settings/image/gif.js"));
    const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
    const readModule = "src/ui/client/images/binary-read.ts";
    const readPath = join(root, readModule.replace(/\.ts$/u, ".js"));
    mkdirSync(dirname(readPath), { recursive: true });
    writeFileSync(readPath, ts.transpileModule(readFileSync(requirePath(readModule), "utf8"), { compilerOptions }).outputText);
    const { readBinaryChunks } = load(readPath);

    for (const data of [backgroundGifBytes(), largeBackgroundGif()]) {
      const metadata = inspectGif(new Uint8Array(data));
      assert.ok(metadata && metadata.frameCount > 1);
      const animation = { data, metadata, name: "fixture.gif", frame: 0, crop: INITIAL_CROP, playSidebar: false };

      inspectSplash = async () => {
        const logo = handlers.get(SPLASH_IPC.logo)({});
        assert.deepEqual(logo.animation, { byteLength: data.byteLength, metadata, crop: INITIAL_CROP });
        const read = async (offset) => handlers.get(SPLASH_IPC.read)({}, offset);
        for (const offset of [-1, 1, data.byteLength, Math.ceil(data.byteLength / GIF_TRANSFER_CHUNK_BYTES) * GIF_TRANSFER_CHUNK_BYTES]) await assert.rejects(read(offset), errorId("error.invalid.request"));

        const chunks = await readBinaryChunks(logo.animation.byteLength, read);
        assert.deepEqual(await new Blob(chunks).arrayBuffer(), data);
        await assert.rejects(readBinaryChunks(data.byteLength, async () => new ArrayBuffer(0)), errorId("error.invalid.request"));
        assert.equal(await readBinaryChunks(data.byteLength, async () => null), null);
        assert.equal(await readBinaryChunks(data.byteLength, read, () => false), null);
        return SPLASH_PRESENTATION.animated;
      };

      const animated = await showSplash(icon, minimumSeconds, primary.workArea, animation);
      assert.equal(animated.presentation, SPLASH_PRESENTATION.animated);
      assert.equal(animated.gifRequested, true);
      assert.equal(handlers.size, 0);
    }

    const data = backgroundGifBytes(singleFrameGifFixture);
    const metadata = inspectGif(new Uint8Array(data));
    assert.equal(metadata.frameCount, 1);
    inspectSplash = () => {
      assert.equal(handlers.get(SPLASH_IPC.logo)({}).animation, null);
      return SPLASH_PRESENTATION.static;
    };
    const still = await showSplash(icon, minimumSeconds, primary.workArea, { data, metadata, name: "fixture.gif", frame: 0, crop: INITIAL_CROP, playSidebar: false });
    assert.equal(still.presentation, SPLASH_PRESENTATION.static);
    assert.equal(still.gifRequested, false);
    assert.equal(handlers.size, 0);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.tray"), () => {
  /** @type {TrayFixture[]} */
  const instances = [];

  class TrayFixture extends EventEmitter {
    destroyed = false;
    image = null;
    /** @type {{ click?: () => void; label?: string }[]} */
    menu = [];
    constructor(image) {
      super();
      this.image = image;
      instances.push(this);
    }
    setToolTip() {}
    setContextMenu(menu) {
      this.menu = menu;
    }
    setImage(image) {
      this.image = image;
    }
    isDestroyed() {
      return this.destroyed;
    }
    destroy() {
      this.destroyed = true;
    }
  }

  const { createTrayController } = injected("src/app/lifecycle/tray.js", {
    electron: {
      Tray: TrayFixture,
      Menu: {
        buildFromTemplate: (items) => items
      }
    }
  });
  const application = createApplication(fixtureVersion);
  const makeImage = () => ({
    resize: () => ({})
  });
  let icon = makeImage();
  let reveals = 0;
  let quits = 0;
  const tray = createTrayController(() => icon, application, () => reveals++, () => quits++);
  assert.equal(tray.setVisible(true), true);
  assert.equal(tray.setVisible(true), true);
  assert.equal(instances.length, 1);
  const first = instances[0];
  first.emit("click");
  first.menu[2].click();
  assert.equal(reveals, 1);
  assert.equal(quits, 1);
  const { appearance, appearanceRevision } = application.snapshot();
  icon = makeImage();
  application.setAppearance({
    expectedRevision: appearanceRevision,
    value: { ...appearance, language: "ja" }
  });
  assert.equal(first.menu[2].label, translate("ja", { id: "ui.quit" }));
  assert.equal(tray.setVisible(false), false);
  assert.equal(first.destroyed, true);
  assert.equal(tray.setVisible(true), true);
  assert.equal(instances.length, 2);
  tray.dispose();
  assert.equal(instances[1].destroyed, true);
});

test(messages.logText("test.settings.normal-bounds"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1080 }
    };
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: {
        screen: {
          getAllDisplays: () => [display],
          getPrimaryDisplay: () => display,
          getDisplayMatching: () => display,
          getDisplayNearestPoint: () => display
        }
      },
      "./platform": {
        canPositionWindow: () => true
      }
    });
    const update = (key, value) => preferences.update({ key, value, expectedRevision: preferences.snapshot()[key].record.revision });
    await update("rememberPosition", true);
    await update("rememberSize", true);
    const geometry = createWindowGeometry(settings, preferences);
    const normal = { x: 25, y: 40, width: 1300, height: 960 };
    const window = {
      getNormalBounds: () => normal,
      getBounds: () => display.workArea
    };
    geometry.save(window);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY), {
      position: { x: normal.x, y: normal.y },
      size: { width: normal.width, height: normal.height },
      displayId: display.id
    });
    assert.deepEqual(createWindowGeometry(settings, preferences).initialOptions().options, { ...normal, minWidth: WINDOW.minWidth, minHeight: WINDOW.minHeight });
    await update("rememberPosition", false);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).position, null);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size.width, normal.width);
    await update("rememberSize", false);
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.default-size"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    const display = {
      id: 1,
      label: "Primary",
      scaleFactor: 1,
      workArea: { x: 0, y: 0, width: 1920, height: 1200 }
    };
    const screen = {
      getAllDisplays: () => [display],
      getPrimaryDisplay: () => display,
      getDisplayMatching: () => display,
      getDisplayNearestPoint: () => display
    };
    const { createWindowGeometry } = injected("src/app/lifecycle/windows/state/geometry.js", {
      electron: { screen },
      "./platform": {
        canPositionWindow: () => true
      }
    });
    const geometry = createWindowGeometry(settings, preferences);
    let bounds = { x: 0, y: 0, ...geometry.initialOptions().options };
    let maximized = true;
    const events = new EventEmitter();
    const window = Object.assign(events, {
      isDestroyed: () => false,
      isFullScreen: () => false,
      isMinimized: () => false,
      isMaximized: () => maximized,
      unmaximize() {
        maximized = false;
        events.emit("unmaximize");
      },
      getNormalBounds: () => bounds,
      getBounds: () => bounds,
      setMinimumSize() {},
      setBounds(next) {
        bounds = next;
      }
    });
    preferences.connect("defaultSize", (value) => geometry.resize(window, value));
    const update = (key, value) => preferences.update({ key, value, expectedRevision: preferences.snapshot()[key].record.revision });
    await update("rememberSize", true);
    const requested = { width: 1600, height: 1000 };
    const result = await update("defaultSize", requested);
    assert.equal(result.application.status, "applied");
    assert.equal(result.application.timing, "immediate");
    preferences.recordEffective("defaultSize", { width: WINDOW.width, height: WINDOW.height }, undefined, INITIAL_SETTING_REVISION);
    assert.deepEqual(preferences.snapshot().defaultSize, result);
    assert.equal(maximized, false);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    assert.equal(bounds.height, requested.height);
    assert.deepEqual(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);

    const manual = { width: 1700, height: 1100 };
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    const restored = createWindowGeometry(settings, preferences).initialOptions().options;
    assert.deepEqual({ width: restored.width, height: restored.height }, manual);
    assert.deepEqual(preferences.get("defaultSize"), requested);
    await update("defaultSize", requested);
    assert.deepEqual(settings.readTyped(WINDOW_GEOMETRY).size, requested);
    assert.equal(bounds.width, requested.width);
    await update("rememberSize", false);
    bounds = { ...bounds, ...manual };
    geometry.save(window);
    assert.equal(settings.readTyped(WINDOW_GEOMETRY).size, null);
    assert.equal(createWindowGeometry(settings, preferences).initialOptions().options.width, requested.width);
  } finally {
    database.close();
  }
});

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
  } finally {
    database.close();
  }
});

function fixtureException() {
  try {
    JSON.parse("{");
  } catch (error) {
    return error;
  }
}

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
    const clipped = bounded.append(message, "error", oversized, "ipc");
    assert.equal(clipped.diagnostic.length, DIAGNOSTIC_LIMIT);
    assert.equal(bounded.append(message, "error", oversized, "ipc").diagnostic, clipped.diagnostic);
    const afterClipping = bounded.append(message, "error", alternative, "ipc");
    assert.equal(afterClipping.diagnostic, `\n${alternative}`);
    assert.equal(bounded.append(message, "error", alternative, "ipc").diagnostic, afterClipping.diagnostic);
  }
});

test(messages.logText("test.settings.failure-details"), async () => {
  for (const language of LANGUAGES) {
    const database = openDatabase(MEMORY_DATABASE);
    try {
      const preferences = createDesktopSettings(createSettings(database));
      const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, language }, undefined, undefined, undefined, preferences);
      const login = /** @type {const} */ ({ key: "login", expectedRevision: INITIAL_SETTING_REVISION, value: true });
      const reason = { id: "error.desktop.login" };
      preferences.connect(login.key, () => false);
      const changed = await application.setDesktopSetting(login);
      const warning = changed.logs.at(-1);
      assert.equal(warning.message.id, "log.desktop.failed");
      assert.deepEqual(warning.message.params, { setting: desktopLogSubject(login.key) });
      assert.equal(warning.level, "warning");
      assert.equal(warning.diagnostic, translate(language, reason));
      assert.doesNotMatch(translate(language, warning.message), /[.。].+/u);

      const raw = fixtureException();
      assert.ok(raw instanceof Error);
      const diagnostic = diagnosticOf(raw);
      preferences.connect(login.key, () => {
        throw raw;
      });
      await preferences.applyStored(login.key);
      const repeated = application.desktopChanged().logs.at(-1);
      assert.equal(repeated.id, warning.id);
      assert.equal(repeated.count, warning.count + 1);
      assert.ok(repeated.diagnostic.endsWith(diagnostic));
      assert.equal(repeated.diagnosticParts.at(-1).level, "warning");
      assert.ok(repeated.diagnosticParts.at(-1).text.includes(translate(language, reason)));
      assert.ok(!translate(language, repeated.message).includes(diagnostic));

      application.setVisible(true);
      assert.equal(application.navigate("logs").unread, 0);
      assert.equal(application.navigate("settings").unread, 0);
    } finally {
      database.close();
    }
  }
});

test(messages.logText("test.settings.ipc-details"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  const handlers = new Map();
  const confirmationRequests = [];
  const nativeConfirmations = [];
  const { CONFIRMATION_DIALOG } = load(join(root, "src/config/app/desktop/dialog.js"));
  const nativeDialog = {
    showMessageBox: async (_parent, options) => {
      nativeConfirmations.push(options);
      return { response: CONFIRMATION_DIALOG.cancel };
    }
  };
  const removedJobs = [];
  const jobs = {
    remove: (id) => {
      removedJobs.push(id);
      return true;
    }
  };
  const ipcMain = {
    handle: (channel, handler) => handlers.set(channel, handler),
    removeHandler: (channel) => handlers.delete(channel)
  };
  const { registerIpc } = injected("src/app/ipc/register.js", {
    electron: { ipcMain, dialog: nativeDialog },
    "./services/build-info": {
      createBuildInfo: () => ({
        read: () => undefined,
        copy: () => true
      })
    },
    "./services/log-export": {
      exportLogs: () => true
    }
  });
  const url = pathToFileURL(join(root, MANIFEST_PATH)).href;
  const frame = { url };
  const webContents = {
    on: () => undefined,
    removeListener: () => undefined,
    mainFrame: frame,
    isDestroyed: () => false,
    isCrashed: () => false,
    getURL: () => url,
    send: (channel, event) => {
      if (channel === IPC.confirmationRequested) confirmationRequests.push(event);
    }
  };
  const window = {
    webContents,
    isDestroyed: () => false,
    isVisible: () => true,
    isMinimized: () => false
  };
  const trusted = { sender: webContents, senderFrame: frame };
  const invoke = (operation, input, event = trusted, version = CONTRACT_VERSION) => handlers.get(IPC[operation])(event, { version, input });
  const preferences = createDesktopSettings(createSettings(database));
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, showTaskbar: true }, undefined, undefined, undefined, preferences);
  const language = DEFAULT_APPEARANCE.language;
  /** @type {import("../../../src/config/shared/messages/types.js").Message<"error.desktop.recovery">} */
  const readFailure = { id: "error.desktop.recovery" };
  preferences.setGuard(() => {
    throw new ApplicationFailure(readFailure);
  });
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const backgroundDirectory = mkdtempSync(join(tmpdir(), "ousia-background-ipc-"));
  const backgroundStorage = openStorage(backgroundDirectory);
  const storage = {
    fileRoot: () => {
      throw raw;
    },
    appearance: backgroundStorage.appearance
  };
  const { dispose } = registerIpc(window, url, application, () => undefined, () => undefined, () => undefined, storage, jobs, {}, () => null);
  try {
    const initialNavigation = application.snapshot();
    const ready = await invoke("ready", { page: initialNavigation.page, category: initialNavigation.settingsCategory });
    assert.equal(ready.ok, true);

    const reset = invoke("resetLocalData", null);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal(confirmationRequests.length, 1);
    const resetConfirmation = confirmationRequests[0];
    assert.equal(resetConfirmation.version, CONTRACT_VERSION);
    assert.equal(resetConfirmation.value.message, translate(language, { id: "ui.debug.reset.confirm" }));
    assert.equal(resetConfirmation.value.detail, translate(language, { id: "ui.debug.reset.detail" }));
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id, accepted: false }, { ...trusted, senderFrame: null })).ok, false);
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id + 1, accepted: true })).value, false);
    assert.equal((await invoke("confirmationResponse", { id: resetConfirmation.value.id, accepted: false })).value, true);
    assert.equal((await reset).value, false);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.debug.reset.cancelled");
    assert.equal((await invoke("snapshot", null)).ok, true);
    assert.equal((await invoke("confirmationAction", "reset")).ok, false);

    const restart = invoke("restart", null);
    await new Promise((resolve) => setImmediate(resolve));
    const restartConfirmation = confirmationRequests.at(-1).value;
    assert.equal(restartConfirmation.message, translate(language, { id: "ui.restart.confirm" }));
    assert.equal((await invoke("confirmationResponse", { id: restartConfirmation.id, accepted: false })).value, true);
    assert.equal((await restart).value, false);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.app.restart.cancelled");

    const jobId = "00000000-0000-0000-0000-000000000001";
    const deletion = invoke("jobRemove", jobId);
    await new Promise((resolve) => setImmediate(resolve));
    const deletionConfirmation = confirmationRequests.at(-1).value;
    assert.equal(deletionConfirmation.message, translate(language, { id: "ui.jobs.remove_confirm" }));
    assert.equal((await invoke("confirmationResponse", { id: deletionConfirmation.id, accepted: false })).value, true);
    assert.equal((await deletion).value, false);
    assert.deepEqual(removedJobs, []);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.job.remove.cancelled");
    const confirmedDeletion = invoke("jobRemove", jobId);
    await new Promise((resolve) => setImmediate(resolve));
    assert.equal((await invoke("confirmationResponse", { id: confirmationRequests.at(-1).value.id, accepted: true })).value, true);
    assert.equal((await confirmedDeletion).value, true);
    assert.deepEqual(removedJobs, [jobId]);
    assert.equal(application.snapshot().logs.at(-1).message.id, "log.job.removed");

    preferences.setGuard(() => undefined);
    preferences.connect("confirmationStyle", (value) => value);
    const style = await invoke("desktopSetting", { key: "confirmationStyle", expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: "system" });
    assert.equal(style.ok, true);
    const customCount = confirmationRequests.length;
    assert.equal((await invoke("resetLocalData", null)).value, false);
    assert.equal(nativeConfirmations.length, 1);
    assert.equal(nativeConfirmations[0].message, resetConfirmation.value.message);
    assert.equal(confirmationRequests.length, customCount);
    assert.equal((await invoke("desktopSetting", { key: "confirmationStyle", expectedRevision: preferences.snapshot().confirmationStyle.record.revision, value: "application" })).ok, true);
    preferences.setGuard(() => {
      throw new ApplicationFailure(readFailure);
    });

    const denied = await invoke("snapshot", null, { ...trusted, senderFrame: null });
    assert.equal(denied.ok, false);
    assert.equal(application.snapshot().logs.at(-1).diagnostic, translate(language, denied.error));
    const invalid = await invoke("snapshot", null, trusted, CONTRACT_VERSION + 1);
    assert.equal(invalid.ok, false);
    assert.equal(application.snapshot().logs.at(-1).diagnostic, translate(language, invalid.error));

    const refused = await invoke("desktopSetting", { key: "tray", expectedRevision: INITIAL_SETTING_REVISION, value: false });
    assert.equal(refused.ok, false);
    const settingFailure = application.snapshot().logs.at(-1);
    assert.equal(settingFailure.message.id, "log.desktop.change.failed");
    assert.deepEqual(settingFailure.message.params, { setting: desktopLogSubject("tray") });
    assert.equal(settingFailure.diagnostic, translate(language, refused.error));
    assert.equal(settingFailure.level, "error");

    const beforeAppearance = application.snapshot();
    const appearanceChange = {
      expectedRevision: beforeAppearance.appearanceRevision,
      value: { ...beforeAppearance.appearance, showTaskbar: false }
    };
    const firstRejection = await invoke("appearance", appearanceChange);
    const firstLog = application.snapshot().logs.at(-1);
    const secondRejection = await invoke("appearance", appearanceChange);
    const afterAppearance = application.snapshot();
    const aggregated = afterAppearance.logs.at(-1);

    assert.equal(firstRejection.ok, false);
    assert.equal(firstRejection.error.id, readFailure.id);
    assert.deepEqual(secondRejection, firstRejection);
    assert.equal(aggregated.id, firstLog.id);
    assert.equal(aggregated.count, firstLog.count + 1);
    assert.equal(aggregated.diagnostic, translate(language, readFailure));
    assert.deepEqual(aggregated.diagnosticParts, firstLog.diagnosticParts);
    assert.equal(afterAppearance.logs.length, beforeAppearance.logs.length + 1);
    assert.equal(afterAppearance.unread, beforeAppearance.unread + 1);
    assert.equal(afterAppearance.appearance.showTaskbar, true);

    const { KEEP_THEME_BACKGROUND } = load(join(root, "src/config/settings/theme/theme-background.js"));
    const { THEME_VISUALS } = load(join(root, "src/config/settings/theme/theme-visuals.js"));
    const command = {
      expectedRevision: afterAppearance.appearanceRevision,
      data: KEEP_THEME_BACKGROUND,
      backgroundMode: "repeat",
      visuals: { backgroundBrightness: THEME_VISUALS.backgroundBrightness.minimum, backgroundBlur: THEME_VISUALS.backgroundBlur.maximum }
    };
    const invalidBackground = await invoke("themeBackgroundSave", {
      ...command,
      visuals: { ...command.visuals, shadowStrength: THEME_VISUALS.shadowStrength.minimum }
    });
    assert.equal(invalidBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, afterAppearance.appearance);
    const updatedBackground = await invoke("themeBackgroundSave", command);
    assert.equal(updatedBackground.ok, true);
    assert.equal(updatedBackground.value.appearanceRevision, afterAppearance.appearanceRevision + 1);
    assert.equal(updatedBackground.value.appearance.backgroundMode, command.backgroundMode);
    assert.deepEqual(updatedBackground.value.appearance.visuals, { ...afterAppearance.appearance.visuals, ...command.visuals });
    assert.equal(updatedBackground.value.appearance.backgroundImage, afterAppearance.appearance.backgroundImage);
    assert.ok(updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.saved"));
    assert.ok(!updatedBackground.value.logs.some(({ message }) => message.id === "log.appearance.background.mode.repeat.applied"));
    const staleBackground = await invoke("themeBackgroundSave", command);
    assert.equal(staleBackground.ok, false);
    assert.deepEqual(application.snapshot().appearance, updatedBackground.value.appearance);

    const asset = encodeBackgroundGif(largeBackgroundGif(), 1, false);
    assert.ok(asset && asset.byteLength > ICON_CROP.maxSourceBytes);
    const uploadCommand = {
      ...command,
      expectedRevision: updatedBackground.value.appearanceRevision,
      data: { byteLength: asset.byteLength }
    };
    const incomplete = await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength });
    assert.equal(incomplete.ok, true);
    assert.equal((await invoke("themeBackgroundSave", uploadCommand)).ok, false);
    assert.equal(application.snapshot().appearance.backgroundImage, null);
    assert.equal((await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength })).ok, true);
    assert.equal((await invoke("themeBackgroundUpload", { action: "append", offset: GIF_TRANSFER_CHUNK_BYTES, data: asset.slice(0, GIF_TRANSFER_CHUNK_BYTES) })).ok, false);
    assert.equal((await invoke("themeBackgroundUpload", { action: "cancel" })).ok, true);
    const beforeUpload = application.snapshot();
    assert.equal((await invoke("themeBackgroundUpload", { action: "begin", byteLength: asset.byteLength })).ok, true);
    for (let offset = 0; offset < asset.byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
      assert.equal((await invoke("themeBackgroundUpload", { action: "append", offset, data: asset.slice(offset, offset + GIF_TRANSFER_CHUNK_BYTES) })).ok, true);
    }
    assert.deepEqual(application.snapshot(), beforeUpload);
    const savedBackground = await invoke("themeBackgroundSave", uploadCommand);
    assert.equal(savedBackground.ok, true);
    const id = savedBackground.value.appearance.backgroundImage;
    assert.ok(id);
    backgroundStorage.appearance.save(savedBackground.value.appearance);
    const descriptor = await invoke("themeBackgroundRead", null);
    assert.deepEqual(descriptor.value, { id, byteLength: asset.byteLength });
    const received = new Uint8Array(asset.byteLength);
    for (let offset = 0; offset < asset.byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
      const chunk = await invoke("themeBackgroundChunk", { id, offset });
      assert.equal(chunk.ok, true);
      received.set(new Uint8Array(chunk.value), offset);
    }
    assert.deepEqual(received.buffer, asset);
    assert.equal((await invoke("themeBackgroundChunk", { id, offset: 0 })).ok, false);
    assert.deepEqual(backgroundStorage.appearance.gifSelection(id), { frame: 1, animated: false });
    const portable = { version: THEME_TRANSFER.gifVersion, name: "GIF", definition: themeDefinition(DEFAULT_APPEARANCE), backgroundAsset: Buffer.from(asset).toString("base64") };
    assert.ok(isThemeTransfer(portable));
    assert.deepEqual(Uint8Array.from(Buffer.from(themeTransferImage(portable), "base64")).buffer, asset);

    const { encodeSplashImage, decodeSplashImage } = load(join(root, "src/config/settings/splash/splash-image.js"));
    const { INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
    const original = backgroundGifBytes();
    const still = encodeBackgroundGif(original, 1, false);
    const splashAsset = encodeSplashImage(still, {
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: 2, rotation: 30 }
    });
    assert.ok(splashAsset);
    assert.equal(decodeBackgroundAsset(splashAsset), null);
    assert.deepEqual(decodeSplashImage(splashAsset), {
      ...decodeBackgroundAsset(still),
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: 2, rotation: 30 }
    });
    assert.deepEqual(decodeSplashImage(still), { ...decodeBackgroundAsset(still), name: null, crop: null });
    assert.equal(decodeSplashImage(splashAsset.slice(0, 12)), null);
    assert.equal(encodeSplashImage(still, {
      name: "fixture.gif",
      crop: { ...INITIAL_CROP, zoom: Infinity }
    }), null);

    async function uploadSplash(data, field) {
      const expectedRevision = application.snapshot().appearanceRevision;
      assert.equal((await invoke("splashImageUpload", { action: "begin", byteLength: data.byteLength })).ok, true);
      for (let offset = 0; offset < data.byteLength; offset += GIF_TRANSFER_CHUNK_BYTES) {
        assert.equal((await invoke("splashImageUpload", { action: "append", offset, data: data.slice(offset, offset + GIF_TRANSFER_CHUNK_BYTES) })).ok, true);
      }
      return invoke("splashImageSave", {
        field,
        expectedRevision,
        data: { byteLength: data.byteLength }
      });
    }

    const dedicated = await uploadSplash(splashAsset, "splashImage");
    assert.equal(dedicated.ok, true);
    const dedicatedId = dedicated.value.appearance.splashImage;
    assert.ok(dedicatedId);
    backgroundStorage.appearance.save(dedicated.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);
    assertFixedLog(dedicated.value.logs.at(-2).message, "log.splash.image.saved");
    assert.equal(dedicated.value.logs.at(-1).message.id, "log.splash.gif.frame.saved");
    assert.deepEqual(dedicated.value.logs.at(-1).message.params, { frame: 2 });
    assertNaturalLog(dedicated.value.logs.at(-1).message);
    assert.throws(() => backgroundStorage.appearance.save({ ...dedicated.value.appearance, backgroundImage: dedicatedId }));

    const beforeRejected = application.snapshot().appearance;
    assert.equal((await uploadSplash(splashAsset, "splashBackgroundImage")).ok, false);
    assert.deepEqual(application.snapshot().appearance, beforeRejected);
    const splashBackground = await uploadSplash(still, "splashBackgroundImage");
    assert.equal(splashBackground.ok, true);
    assert.equal(splashBackground.value.appearance.splashBackgroundMode, "image");
    assert.equal(splashBackground.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(splashBackground.value.appearance);
    const color = updateTheme(application, { splashBackgroundMode: "color" });
    const removed = await invoke("splashImageSave", { field: "splashBackgroundImage", expectedRevision: color.appearanceRevision, data: null });
    assert.equal(removed.ok, true);
    assert.equal(removed.value.appearance.splashBackgroundImage, null);
    assert.equal(removed.value.appearance.splashBackgroundMode, "transparent");
    assert.equal(removed.value.appearance.splashImage, dedicatedId);
    backgroundStorage.appearance.save(removed.value.appearance);
    assert.deepEqual(backgroundStorage.appearance.read(dedicatedId), splashAsset);

    const storageResult = await invoke("storageRoot", null);
    assert.equal(storageResult.ok, false);
    const storageFailure = application.snapshot().logs.at(-1);
    assert.equal(storageFailure.message.id, "log.settings.operation.failed");
    assert.ok(storageFailure.diagnostic.startsWith(translate(language, storageResult.error)));
    assert.ok(storageFailure.diagnostic.endsWith(diagnosticOf(raw)));
    assert.ok(storageFailure.diagnosticParts.length);

    const iconError = "error.app.icon.decode_failed";
    const iconResult = await invoke("reportClientFailure", iconError);
    assert.equal(iconResult.ok, true);
    const iconFailure = application.snapshot().logs.at(-1);
    assert.equal(iconFailure.message.id, "log.app.icon.failed");
    assert.equal(iconFailure.diagnostic, translate(language, { id: iconError }));
    assert.equal(iconFailure.source, "renderer");
  } finally {
    dispose();
    backgroundStorage.close();
    rmSync(backgroundDirectory, { recursive: true, force: true });
    database.close();
  }
});

test(messages.logText("test.settings.job-details"), async () => {
  const { createJobs } = load(join(root, "src/jobs/entry.js"));
  const { WORKER } = load(join(root, "src/config/runtime/contract.js"));
  const raw = fixtureException();
  assert.ok(raw instanceof Error);
  const job = {
    id: fixtureVersion,
    state: "queued",
    manifest: { outputRoot: root, protocolVersion: WORKER.protocolVersion }
  };
  const storage = {
    fileRoot: () => root,
    jobs: {
      next: () => job.state === "queued" ? job : null,
      get: () => job,
      begin: () => {
        job.state = "running";
      },
      transition: (_id, previous, next) => {
        assert.equal(job.state, previous);
        job.state = next;
      }
    }
  };
  const runtime = {
    execute: () => {
      throw raw;
    },
    close: async () => undefined
  };
  const application = createApplication(fixtureVersion);
  const jobs = createJobs(storage, runtime, () => undefined, (id, detail) => {
    application.log({ id: "log.job.failed" }, "error", failureDiagnostic(DEFAULT_APPEARANCE.language, { id }, detail), "native");
  });

  jobs.start();
  await new Promise((resolve) => setImmediate(resolve));
  const failure = application.snapshot().logs.at(-1);
  assert.equal(job.state, "failed");
  assert.equal(failure.message.id, "log.job.failed");
  assert.equal(failure.level, "error");
  assert.equal(failure.source, "native");
  assert.ok(failure.diagnostic.startsWith(translate(DEFAULT_APPEARANCE.language, { id: "error.request.failed" })));
  assert.ok(failure.diagnostic.endsWith(diagnosticOf(raw)));
  assert.ok(failure.diagnosticParts.length);
  await jobs.close();
});

function topmostFixture() {
  let effective = false;
  let visible = true;
  let minimized = false;
  let destroyed = false;
  let accept = true;
  let delayed = false;
  let ignoreFirst = false;
  let attempts = 0;
  let reads = 0;
  let desired = false;
  const delayedObservations = 4;
  const window = {
    isDestroyed: () => destroyed,
    isVisible: () => visible,
    isMinimized: () => minimized,
    setAlwaysOnTop(value) {
      attempts += 1;
      desired = value;
      reads = 0;
      if (accept && !delayed && (!ignoreFirst || attempts > 1)) effective = value;
    },
    isAlwaysOnTop() {
      if (accept && delayed && ++reads >= delayedObservations) effective = desired;
      return effective;
    }
  };
  return {
    window,
    attempts: () => attempts,
    delayApplication: () => {
      delayed = true;
    },
    rejectApplication: () => {
      accept = false;
    },
    ignoreFirstApplication: () => {
      ignoreFirst = true;
    },
    acceptApplication: () => {
      accept = true;
      delayed = false;
    },
    setVisible: (value) => {
      visible = value;
    },
    setMinimized: (value) => {
      minimized = value;
    },
    destroy: () => {
      destroyed = true;
    }
  };
}

test(messages.logText("test.settings.topmost-delayed"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.delayApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    const pending = preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "pending");
    const result = await pending;
    assert.equal(result.application.status, "applied");
    assert.equal(result.application.effective, true);
    assert.equal(fixture.attempts(), 1);
    assert.deepEqual(failures, []);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-hidden"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    const operations = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    fixture.setVisible(false);
    const result = await preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(result.application.status, "pending");
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    fixture.setVisible(true);
    fixture.setMinimized(true);
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "pending");
    assert.equal(fixture.attempts(), 0);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    fixture.setMinimized(false);
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.deepEqual(failures, []);
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-superseded"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const first = topmostFixture();
    let fixture = first;
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    first.rejectApplication();
    const old = preferences.applyStored("alwaysOnTop");
    first.acceptApplication();
    const updated = preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    await Promise.all([old, updated]);
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    const superseded = preferences.applyStored("alwaysOnTop");
    first.destroy();
    fixture = topmostFixture();
    await preferences.applyStored("alwaysOnTop");
    await superseded;
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.deepEqual(failures, []);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-rejected"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const fixture = topmostFixture();
    fixture.rejectApplication();
    const topmost = createWindowTopmost(() => fixture.window);
    const preferences = createDesktopSettings(createSettings(database));
    const failures = [];
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    preferences.connect("alwaysOnTop", topmost.apply, topmost.read);
    const rejected = await preferences.update({ key: "alwaysOnTop", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, false);
    assert.equal(failures.length, 1);
    assert.deepEqual(failures.at(0), { key: "alwaysOnTop", error: "error.desktop.apply" });
    fixture.acceptApplication();
    await preferences.applyStored("alwaysOnTop");
    assert.equal(preferences.snapshot().alwaysOnTop.application.effective, true);
    assert.equal(preferences.snapshot().alwaysOnTop.application.status, "applied");
    assert.equal(failures.length, 1);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.topmost-retry"), async () => {
  const fixture = topmostFixture();
  fixture.ignoreFirstApplication();
  const topmost = createWindowTopmost(() => fixture.window);
  assert.equal(await topmost.apply(true), true);
  assert.equal(fixture.attempts(), TOPMOST_CONFIRMATION.attempts);
});

test(messages.logText("test.settings.opacity"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    const failures = [];
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));

    const { minimum, maximum } = WINDOW_OPACITY_PERCENT;
    let effective = opacityFraction(maximum);
    let accept = true;
    let available = true;
    const window = {
      isDestroyed: () => false,
      getOpacity: () => effective,
      setOpacity: (value) => {
        if (accept) effective = value;
      }
    };
    const opacity = createWindowOpacity(() => available ? window : null, true);
    preferences.connect("opacity", opacity.apply, opacity.read);

    const applied = await preferences.update({ key: "opacity", expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(applied.application.status, "applied");
    assert.equal(applied.application.effective, minimum);
    assert.equal(effective, opacityFraction(minimum));
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
    assert.equal(createDesktopSettings(createSettings(database)).get("opacity"), minimum);
    await preferences.applyStored("opacity");
    assert.equal(operations.length, 2);

    accept = false;
    const rejected = await preferences.update({ key: "opacity", expectedRevision: applied.record.revision, value: maximum });
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, minimum);
    assert.deepEqual(failures, [
      { key: "opacity", error: "error.desktop.apply" }
    ]);

    available = false;
    const pending = await preferences.update({ key: "opacity", expectedRevision: rejected.record.revision, value: minimum });
    assert.equal(pending.application.status, "pending");
    available = true;
    accept = true;
    await preferences.applyStored("opacity");
    assert.equal(preferences.snapshot().opacity.application.effective, minimum);

    const unsupported = createWindowOpacity(() => window, false);
    assert.throws(() => unsupported.apply(minimum), errorId("error.desktop.unsupported"));
    assert.equal(DESKTOP_SETTINGS.opacity.validate(minimum - 1), false);
    assert.equal(DESKTOP_SETTINGS.opacity.validate(maximum + 1), false);
    assert.equal(DESKTOP_SETTINGS.opacity.validate(Number.NaN), false);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.inactive-opacity"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    preferences.setOperationReporter((message) => operations.push(message));
    const { minimum, maximum } = WINDOW_OPACITY_PERCENT;
    let focused = true;
    let visible = true;
    let minimized = false;
    let effective = opacityFraction(maximum);
    const window = {
      isDestroyed: () => false,
      isFocused: () => focused,
      isVisible: () => visible,
      isMinimized: () => minimized,
      getOpacity: () => effective,
      setOpacity: (value) => {
        effective = value;
      }
    };
    const opacity = connectWindowOpacity(preferences, () => window, true);
    const pending = await preferences.update({ key: "inactiveOpacity", expectedRevision: INITIAL_SETTING_REVISION, value: minimum });
    assert.equal(pending.application.status, "pending");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);
    assert.equal(effective, opacityFraction(maximum));

    focused = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(minimum));
    assert.equal(preferences.snapshot().inactiveOpacity.application.status, "applied");
    focused = true;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));

    minimized = true;
    focused = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));
    minimized = false;
    visible = false;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(maximum));
    visible = true;
    await opacity.reconcile();
    assert.equal(effective, opacityFraction(minimum));

    await preferences.update({ key: "inactiveOpacity", expectedRevision: pending.record.revision, value: FOLLOW_ACTIVE_OPACITY });
    assert.equal(effective, opacityFraction(maximum));
    assert.equal(preferences.snapshot().inactiveOpacity.application.effective, FOLLOW_ACTIVE_OPACITY);
    const count = operations.length;
    await opacity.reconcile();
    assert.equal(operations.length, count);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.title-bar"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    preferences.setOperationReporter((message) => operations.push(message));
    const initial = preferences.snapshot().titleBar.record;
    assert.equal(initial.value, "system");
    const pending = await preferences.update({ key: "titleBar", expectedRevision: initial.revision, value: "custom" });
    assert.equal(pending.application.status, "pending");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved"]);

    preferences.recordEffective("titleBar", "system", undefined, initial.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, "pending");
    assert.equal(preferences.snapshot().titleBar.application.effective, "system");
    assert.equal(operations.length, 1);

    const restored = createDesktopSettings(createSettings(database));
    assert.equal(restored.get("titleBar"), "custom");
    preferences.recordEffective("titleBar", "custom", undefined, pending.record.revision);
    assert.equal(preferences.snapshot().titleBar.application.status, "applied");
    assert.deepEqual(operations.map(({ id }) => id), ["log.desktop.saved", "log.desktop.applied"]);
    assert.ok(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: true }));
    assert.ok(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: false }));
    assert.equal(isRequest("titleBarObserved", { version: CONTRACT_VERSION, input: "custom" }), false);
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.title-bar-palette"), () => {
  const { createWindowTitleBar } = /** @type {typeof import("../../../src/app/lifecycle/windows/presentation/title-bar.js")} */ (load(join(root, "src/app/lifecycle/windows/presentation/title-bar.js")));
  const { DESKTOP_PLATFORMS } = load(join(root, "src/config/app/desktop/platform.js"));
  const { TITLE_BAR_OPTIONS } = load(join(root, "src/config/app/desktop/window.js"));
  let systemDark = false;
  let now = new Date(2026, 0, 1, 6, 59);
  const application = createApplication(fixtureVersion, { ...DEFAULT_APPEARANCE, theme: "dark" }, undefined, undefined, undefined, undefined, () => systemDark, () => now);
  const initial = application.snapshot();
  const titleBar = createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, initial);
  const dark = { color: "#00000000", symbolColor: "#ffffff" };
  const light = { color: "#00000000", symbolColor: "#000000" };
  assert.deepEqual(titleBar.options, { titleBarStyle: "hidden", titleBarOverlay: dark });

  for (const platform of [DESKTOP_PLATFORMS.windows, DESKTOP_PLATFORMS.linux, DESKTOP_PLATFORMS.mac]) {
    const standard = createWindowTitleBar("system", platform, initial);
    assert.deepEqual(standard.options, TITLE_BAR_OPTIONS.system);
    standard.synchronize(initial, () => assert.fail());
    if (platform === DESKTOP_PLATFORMS.windows) continue;

    const custom = createWindowTitleBar("custom", platform, initial);
    assert.deepEqual(custom.options, TITLE_BAR_OPTIONS.custom);
    custom.synchronize(initial, () => assert.fail());
  }

  /** @type {{ color: string, symbolColor: string }[]} */
  const submitted = [];
  const unsubscribe = application.subscribe((snapshot) => titleBar.synchronize(snapshot, (palette) => submitted.push(palette)));
  /** @param {Partial<import("../../../src/config/settings/appearance/appearance.js").Appearance>} change */
  function update(change) {
    const current = application.snapshot();
    return application.setAppearance({
      expectedRevision: current.appearanceRevision,
      value: { ...current.appearance, ...change }
    });
  }

  try {
    application.refreshTheme();
    assert.deepEqual(submitted, []);
    const manualLight = update({ theme: "light" });
    assert.deepEqual(submitted, [light]);
    assert.deepEqual(createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, manualLight).options.titleBarOverlay, light);
    update({ theme: "dark" });
    assert.deepEqual(submitted, [light, dark]);
    update({ theme: "system" });
    assert.deepEqual(submitted, [light, dark, light]);
    systemDark = true;
    application.refreshTheme();
    assert.deepEqual(submitted, [light, dark, light, dark]);
    update({ theme: "scheduled" });
    assert.equal(submitted.length, 4);
    now = new Date(2026, 0, 1, 7, 0);
    application.refreshScheduledTheme();
    assert.deepEqual(submitted.at(-1), light);
    update({
      theme: "custom",
      customTheme: {
        base: "dark",
        colors: {}
      }
    });
    assert.deepEqual(submitted.at(-1), dark);
    update({
      customTheme: {
        base: "dark",
        colors: { background: "#f0f0f0" }
      }
    });
    assert.deepEqual(submitted.at(-1), light);
    update({
      customTheme: {
        base: "light",
        colors: { background: "#101010" }
      }
    });
    assert.deepEqual(submitted.at(-1), dark);
    assert.equal(submitted.length, 8);
    application.desktopChanged();
    titleBar.synchronize(manualLight, () => assert.fail());
    assert.equal(submitted.length, 8);

    const current = application.snapshot();
    const failure = new Error();
    const retry = createWindowTitleBar("custom", DESKTOP_PLATFORMS.windows, manualLight);
    assert.throws(() => retry.synchronize(current, () => {
      throw failure;
    }), (error) => error === failure);
    retry.synchronize(current, () => assert.fail());
    const next = update({ theme: "dark" });
    retry.synchronize(next, (palette) => assert.deepEqual(palette, dark));
    retry.synchronize(next, () => assert.fail());
    assertFixedLog({ id: "log.window.title_bar.palette.failed" }, "log.window.title_bar.palette.failed");
  } finally {
    unsubscribe();
  }
});

test(messages.logText("test.settings.size-lock"), async () => {
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    const operations = [];
    const failures = [];
    preferences.setOperationReporter((message) => operations.push(message));
    preferences.setFailureReporter((key, error) => failures.push({ key, error }));
    let resizable = true;
    let maximized = true;
    let fullscreen = false;
    let minimized = false;
    let accept = true;
    const window = {
      isDestroyed: () => false,
      isMaximized: () => maximized,
      isMinimized: () => minimized,
      isFullScreen: () => fullscreen,
      isResizable: () => resizable,
      setResizable: (value) => {
        if (accept) resizable = value;
      }
    };
    const lock = createWindowSizeLock(() => window);
    preferences.connect("sizeLocked", lock.apply, lock.read);
    const pending = await preferences.update({ key: "sizeLocked", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    assert.equal(pending.application.status, "pending");
    assert.equal(resizable, true);
    maximized = false;
    await preferences.applyStored("sizeLocked");
    assert.equal(resizable, false);
    assert.equal(preferences.snapshot().sizeLocked.application.effective, true);

    fullscreen = true;
    assert.equal(lock.apply(false), undefined);
    fullscreen = false;
    minimized = true;
    assert.equal(lock.apply(false), undefined);
    minimized = false;
    accept = false;
    const rejected = await preferences.update({ key: "sizeLocked", expectedRevision: pending.record.revision, value: false });
    assert.equal(rejected.application.status, "failed");
    assert.equal(rejected.application.effective, true);
    assert.deepEqual(failures, [
      { key: "sizeLocked", error: "error.desktop.apply" }
    ]);
    assert.equal(createDesktopSettings(createSettings(database)).get("sizeLocked"), false);
    accept = true;
    await preferences.applyStored("sizeLocked");
    assert.equal(resizable, true);
    assert.equal(preferences.snapshot().sizeLocked.application.status, "applied");
    for (const message of operations) assertNaturalLog(message);
  } finally {
    database.close();
  }
});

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

test(messages.logText("test.settings.theme-accent"), () => {
  assert.ok(THEME_COLOR_ROLES.includes("accent"));
  assert.equal(isThemeColors({ accent: "#123abc" }), true);
  for (const invalid of ["red", "url(https://invalid)", "#123", "#123456; color: red"]) assert.equal(isThemeColors({ accent: invalid }), false);
  assert.equal(isThemeColors({ unsupported: "#123abc" }), false);
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  /** @type {import("../../../src/config/settings/appearance/appearance.js").Appearance} */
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

const { THEME_VISUALS, THEME_VISUAL_KEYS, isThemeVisuals, isThemeVisualValue } = load(join(root, "src/config/settings/theme/theme-visuals.js"));
const { activeThemeColors, effectiveThemeVisuals, effectiveThemeBackground, sameAppearanceProjection } = load(join(root, "src/config/settings/theme/theme.js"));
const { BACKGROUND_MODES, decodeBackgroundAsset, encodeBackgroundGif, themeImageDimensions } = load(join(root, "src/config/settings/theme/theme-background.js"));
const { themeDefinition, isThemePresetLibrary } = load(join(root, "src/config/settings/theme/theme-presets.js"));
const { THEME_TRANSFER, isThemeTransfer, themeTransferImage } = load(join(root, "src/config/settings/theme/theme-transfer.js"));
const { openStorage } = load(join(root, "src/storage/entry.js"));

function observeTheme(snapshot) {
  return { revision: snapshot.projectionRevision, language: snapshot.appearance.language, theme: snapshot.resolvedTheme, colors: activeThemeColors(snapshot.appearance, snapshot.resolvedTheme), visuals: effectiveThemeVisuals(snapshot.appearance), backgroundImage: effectiveThemeBackground(snapshot.appearance), backgroundMode: snapshot.appearance.backgroundMode, highContrast: snapshot.appearance.highContrast };
}

function updateTheme(application, value) {
  const snapshot = application.snapshot();
  return application.setAppearance({
    expectedRevision: snapshot.appearanceRevision,
    value: { ...snapshot.appearance, ...value }
  });
}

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

test(messages.logText("test.settings.theme-preset-lifecycle"), () => {
  const application = createApplication(fixtureVersion);
  const command = (action) => application.changeThemePreset({ expectedRevision: application.snapshot().appearanceRevision, ...action });
  const name = "Sample";
  const first = command({ action: "save", name }).appearance.themePresets.entries[0];
  const duplicate = command({ action: "duplicate", id: first.id, name }).appearance.themePresets.entries[1];
  assert.notEqual(first.id, duplicate.id);
  command({ action: "rename", id: duplicate.id, name: "Sample copy" });
  const selected = command({ action: "apply", id: first.id });
  assert.equal(selected.appearance.themePresets.selected, first.id);
  const confirmed = application.confirmAppearance(observeTheme(selected));
  assertFixedLog(confirmed.logs.find(({ message }) => message.id === "log.theme.preset.applied").message, "log.theme.preset.applied");
  const removed = command({ action: "delete", id: first.id }).appearance;
  assert.equal(removed.themePresets.selected, null);
  assert.deepEqual(themeDefinition(removed), first.definition);
  assert.equal(removed.themePresets.entries[0].name, "Sample copy");
  assert.equal(isThemePresetLibrary({
    selected: null,
    entries: [first, first]
  }), false);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(removed))), removed);
});

test(messages.logText("test.settings.theme-managed-background"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-theme-"));
  const image = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aAxoAAAAASUVORK5CYII=", "base64")).buffer;
  assert.deepEqual(themeImageDimensions(image), { width: 1, height: 1 });
  assert.equal(themeImageDimensions(new ArrayBuffer(image.byteLength)), null);
  let storage = openStorage(directory);
  try {
    const id = storage.appearance.commit(image);
    const value = { ...DEFAULT_APPEARANCE, backgroundImage: id };
    storage.appearance.save(value);
    assert.deepEqual(storage.appearance.read(id), image);
    storage.close();
    storage = openStorage(directory);
    assert.deepEqual(storage.appearance.read(id), image);
    const destination = join(directory, "relocated");
    mkdirSync(destination);
    storage.relocate(destination);
    assert.deepEqual(storage.appearance.read(id), image);
    storage.appearance.save(DEFAULT_APPEARANCE);
    assert.throws(() => storage.appearance.read(id), errorId("error.theme.background.invalid"));
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

const backgroundGifFixture = "R0lGODlhIAAYAIEAANwUHgAAAAAAAAAAACH/C05FVFNDQVBFMi4wAwEAAAAh+QQAMgAAACwAAAAAIAAYAAAILwABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJjQEBACH5BAEyAAEALAAAAAAgABgAgRTSKAAAAAAAAAAAAAgvAAEIHEiwoMGDCBMqXMiwocOHECNKnEixosWLGDNq3Mixo8ePIEOKHEmypMmNAQEAOw==";
const singleFrameGifFixture = "R0lGODdhIAAYAIEAANwUHgAAAAAAAAAAACwAAAAAIAAYAEAILwABCBxIsKDBgwgTKlzIsKHDhxAjSpxIsaLFixgzatzIsaPHjyBDihxJsqTJjQEBADs=";

function backgroundGifBytes(fixture = backgroundGifFixture) {
  return Uint8Array.from(Buffer.from(fixture, "base64")).buffer;
}

function largeBackgroundGif() {
  const original = new Uint8Array(backgroundGifBytes());
  const commentExtensionLabel = 0xfe;
  const subBlockPayload = 255;
  const subBlockLength = subBlockPayload + 1;
  const blockCount = Math.ceil(ICON_CROP.maxSourceBytes / subBlockLength);
  const blocks = new Uint8Array(blockCount * subBlockLength);
  for (let offset = 0; offset < blocks.length; offset += subBlockLength) blocks[offset] = subBlockPayload;

  const extensionHeader = Uint8Array.of(GIF_STRUCTURE.marker.extension, commentExtensionLabel);
  const extensionEnd = Uint8Array.of(0, GIF_STRUCTURE.marker.trailer);
  return Uint8Array.from(Buffer.concat([original.subarray(0, -1), extensionHeader, blocks, extensionEnd])).buffer;
}

test(messages.logText("test.settings.theme-background-gif"), () => {
  const gif = backgroundGifBytes();
  const animated = encodeBackgroundGif(gif, 0, true);
  const still = encodeBackgroundGif(gif, 1, false);
  assert.ok(animated && still);
  assert.deepEqual(decodeBackgroundAsset(animated), {
    mime: GIF_MIME,
    data: gif,
    metadata: { width: 32, height: 24, frameCount: 2 },
    frame: 0,
    animated: true
  });
  assert.deepEqual(decodeBackgroundAsset(still), {
    mime: GIF_MIME,
    data: gif,
    metadata: { width: 32, height: 24, frameCount: 2 },
    frame: 1,
    animated: false
  });
  assert.equal(encodeBackgroundGif(gif, -1, false), null);
  assert.equal(encodeBackgroundGif(gif, 2, false), null);
  assert.equal(encodeBackgroundGif(backgroundGifBytes(singleFrameGifFixture), 0, true), null);
  assert.ok(encodeBackgroundGif(backgroundGifBytes(singleFrameGifFixture), 0, false));
  assert.equal(decodeBackgroundAsset(animated.slice(0, -1)), null);
  assert.equal(decodeBackgroundAsset(gif), null);
  assert.equal(decodeBackgroundAsset(new ArrayBuffer(animated.byteLength)), null);

  const directory = mkdtempSync(join(tmpdir(), "ousia-theme-"));
  let storage = openStorage(directory);
  try {
    const animatedId = storage.appearance.commit(animated);
    const stillId = storage.appearance.commit(still);
    assert.notEqual(animatedId, stillId);
    assert.equal(storage.appearance.commit(animated), animatedId);
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, storage.appearance.save, undefined, undefined, undefined, undefined, undefined, storage.appearance.gifSelection);
    const first = updateTheme(application, { backgroundImage: animatedId });
    assertFixedLog(first.logs.find(({ message }) => message.id === "log.appearance.background.gif.animated.saved").message, "log.appearance.background.gif.animated.saved");
    assert.ok(!first.logs.some(({ message }) => message.id === "log.appearance.background.gif.animated.applied"));
    const projected = application.confirmAppearance(observeTheme(first));
    assertFixedLog(projected.logs.find(({ message }) => message.id === "log.appearance.background.gif.animated.applied").message, "log.appearance.background.gif.animated.applied");
    const preset = application.changeThemePreset({ expectedRevision: first.appearanceRevision, action: "save", name: "GIF" });
    const retained = preset.appearance.themePresets.entries[0];
    assert.ok(retained);

    // The first save removed unreferenced assets; commit the still variant before selecting it.
    const selectedStillId = storage.appearance.commit(still);
    const selectedStill = updateTheme(application, { backgroundImage: selectedStillId });
    const saved = selectedStill.logs.find(({ message }) => message.id === "log.appearance.background.gif.still.saved");
    assert.deepEqual(saved?.message.params, { frame: 2 });
    assertNaturalLog(saved.message);
    assert.ok(!selectedStill.logs.some(({ message }) => message.id === "log.appearance.background.gif.still.applied"));
    const confirmed = application.confirmAppearance(observeTheme(selectedStill));
    const applied = confirmed.logs.find(({ message }) => message.id === "log.appearance.background.gif.still.applied");
    assert.deepEqual(applied?.message.params, { frame: 2 });
    assertNaturalLog(applied.message);
    assert.deepEqual(application.confirmAppearance(observeTheme(confirmed)), confirmed);
    storage.close();
    storage = openStorage(directory);
    assert.deepEqual(storage.appearance.read(selectedStillId), still);
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    assert.deepEqual(storage.appearance.gifSelection(selectedStillId), { frame: 1, animated: false });
    assert.deepEqual(storage.appearance.gifSelection(animatedId), { frame: 0, animated: true });
    const destination = join(directory, "relocated");
    mkdirSync(destination);
    storage.relocate(destination);
    assert.deepEqual(storage.appearance.read(selectedStillId), still);
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    const withoutActive = { ...selectedStill.appearance, backgroundImage: null };
    storage.appearance.save(withoutActive);
    assert.throws(() => storage.appearance.read(selectedStillId), errorId("error.theme.background.invalid"));
    assert.deepEqual(storage.appearance.read(animatedId), animated);
    storage.appearance.save(DEFAULT_APPEARANCE);
    assert.throws(() => storage.appearance.read(animatedId), errorId("error.theme.background.invalid"));
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.theme-transfer-validation"), () => {
  const value = { version: THEME_TRANSFER.version, name: "Sample", definition: themeDefinition(DEFAULT_APPEARANCE), backgroundPng: null };
  for (const backgroundMode of BACKGROUND_MODES) {
    const transfer = {
      ...value,
      definition: { ...value.definition, backgroundMode }
    };
    assert.ok(isThemeTransfer(JSON.parse(JSON.stringify(transfer))));
  }
  assert.equal(isThemeTransfer({ ...value, version: THEME_TRANSFER.version + 1 }), false);
  assert.equal(isThemeTransfer({
    ...value,
    definition: { ...value.definition, backgroundImage: "../outside.png" }
  }), false);
  assert.equal(isThemeTransfer({
    ...value,
    definition: { ...value.definition, extra: true }
  }), false);
  assert.equal(isThemeTransfer({ ...value, backgroundPng: "../outside.png" }), false);
  assert.equal(themeTransferImage(value), null);

  const asset = encodeBackgroundGif(backgroundGifBytes(), 1, false);
  assert.ok(asset);
  const gif = { version: THEME_TRANSFER.gifVersion, name: value.name, definition: value.definition, backgroundAsset: Buffer.from(asset).toString("base64") };
  const imported = JSON.parse(JSON.stringify(gif));
  assert.ok(isThemeTransfer(imported));
  const embedded = themeTransferImage(imported);
  assert.ok(embedded);
  assert.deepEqual(Uint8Array.from(Buffer.from(embedded, "base64")).buffer, asset);
  assert.equal(isThemeTransfer({ ...gif, version: THEME_TRANSFER.version }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundAsset: "../outside.gif" }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundAsset: null }), false);
  assert.equal(isThemeTransfer({ ...gif, backgroundPng: null }), false);
});

test(messages.logText("test.settings.theme-contrast-layer"), () => {
  const application = createApplication(fixtureVersion);
  const original = updateTheme(application, {
    theme: "custom",
    customTheme: {
      base: "dark",
      colors: { background: "#123abc" }
    }
  });
  application.confirmAppearance(observeTheme(original));
  const enabled = updateTheme(application, { highContrast: true });
  assert.deepEqual(enabled.appearance.customTheme, original.appearance.customTheme);
  assert.deepEqual(enabled.appearance.visuals, original.appearance.visuals);
  assertFixedLog(enabled.logs.find(({ message }) => message.id === "log.appearance.contrast.enabled.saved").message, "log.appearance.contrast.enabled.saved");
  for (const base of ["light", "dark"]) {
    const colors = activeThemeColors(enabled.appearance, base);
    for (const role of ["text-primary", "text-secondary", "accent", "gain-positive", "gain-negative"]) assert.ok(themeContrast(colors[role], colors.background) >= 4.5);
    assert.ok(themeContrast(colors["badge-foreground"], colors["badge-background"]) >= 4.5);
  }
  const applied = application.confirmAppearance(observeTheme(enabled));
  assertFixedLog(applied.logs.find(({ message }) => message.id === "log.appearance.contrast.enabled.applied").message, "log.appearance.contrast.enabled.applied");
  const disabled = updateTheme(application, { highContrast: false });
  assert.deepEqual(disabled.appearance, original.appearance);
  assert.deepEqual(observeTheme(disabled).colors, original.appearance.customTheme.colors);
  const restored = application.confirmAppearance(observeTheme(disabled));
  assertFixedLog(restored.logs.find(({ message }) => message.id === "log.appearance.contrast.disabled.applied").message, "log.appearance.contrast.disabled.applied");
});

const { DEFAULT_SIDEBAR, SIDEBAR_WIDTH, isSidebarValues, restoreSidebar } = load(join(root, "src/config/settings/interface/sidebar.js"));
const { DEFAULT_PRESENTATION, isPresentationValues } = load(join(root, "src/config/settings/interface/presentation.js"));
const sidebarObserved = { width: SIDEBAR_WIDTH.initial, placement: true, mode: true, autoCollapse: true, order: true, hidden: true, favorites: true };

const { UI_SCALE, BASE_FONT_SIZE, DEFAULT_INTERFACE, NUMERIC_FONT_MODES, NUMERIC_FONT_PREFIX, UI_DENSITIES, isInterfaceValues } = load(join(root, "src/config/settings/interface/interface.js"));

test(messages.logText("test.settings.interface-scaling"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, uiScale: UI_SCALE.choices.at(-1) };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assert.equal(saved.logs.at(-1).message.id, "log.interface.saved");
  assertNaturalLog(saved.logs.at(-1).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: initial.appearanceRevision, values: DEFAULT_INTERFACE }), saved);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: null }
  });
  assert.equal(failed.logs.at(-1).message.id, "log.interface.failed");
  assert.deepEqual(application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, uiScale: null }
  }), failed);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  assert.deepEqual(application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values }), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(applied.appearance))), applied.appearance);
  assert.equal(isInterfaceValues({ ...values, uiScale: 200 }), false);
  for (const uiScale of [50, 67, 75, 80, 90, 100, 110, 125, 133, 140, 150, 175]) {
    assert.equal(isInterfaceValues({ ...values, uiScale }), true);
  }
  for (const uiScale of [25, 33]) {
    const typography = { ...values, uiScale, fontSize: BASE_FONT_SIZE.maximum, density: UI_DENSITIES[0] };
    assert.equal(isInterfaceValues(typography), false);
    assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, typography }).typography, { ...typography, uiScale: 50 });
  }
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 26 }
  }), null);
  assert.equal(isInterfaceValues({ ...values, uiScale: 124 }), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 124 }
  }).typography.uiScale, 125);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    typography: { ...values, uiScale: 200 }
  }).typography.uiScale, 175);
  const legacy = { ...DEFAULT_APPEARANCE };
  delete legacy.typography;
  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
});

test(messages.logText("test.settings.interface-font"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontFamily: "Inter" };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(-1).message);
  const failed = application.confirmInterface({
    presentation: DEFAULT_PRESENTATION,
    sidebar: sidebarObserved,
    revision: saved.appearanceRevision,
    values: { ...values, fontFamily: null }
  });
  assert.equal(failed.logs.at(-1).message.id, "log.interface.failed");
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assert.deepEqual(restoreAppearance({
    ...applied.appearance,
    typography: { uiScale: UI_SCALE.initial }
  }).typography, DEFAULT_INTERFACE);
  const customFonts = { ...values, numericFont: `${NUMERIC_FONT_PREFIX}Inter`, fontSize: BASE_FONT_SIZE.maximum };
  const configured = application.setAppearance({
    expectedRevision: applied.appearanceRevision,
    value: { ...applied.appearance, typography: customFonts }
  });
  const confirmed = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: configured.appearanceRevision, values: customFonts });
  const resetFonts = { ...customFonts, fontFamily: DEFAULT_INTERFACE.fontFamily, numericFont: DEFAULT_INTERFACE.numericFont };
  const reset = application.setAppearance({
    expectedRevision: confirmed.appearanceRevision,
    value: { ...confirmed.appearance, typography: resetFonts }
  });
  assert.deepEqual(reset.appearance.typography, resetFonts);
  assert.deepEqual(reset.logs.slice(-2).map(({ message }) => {
    assert.ok(message.id === "log.interface.saved");
    return message.params.setting.id;
  }), ["ui.interface.fontFamily", "ui.interface.numericFont"]);
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetFonts });
  assert.deepEqual(resetApplied.logs.slice(-2).map(({ message }) => {
    assert.ok(message.id === "log.interface.applied");
    return message.params.setting.id;
  }), ["ui.interface.fontFamily", "ui.interface.numericFont"]);
  for (const entry of resetApplied.logs.slice(-2)) {
    assert.equal(entry.message.id, "log.interface.applied");
    assertNaturalLog(entry.message);
  }
  assert.equal(isInterfaceValues({ ...values, fontFamily: "\n" }), false);
});

test(messages.logText("test.settings.interface-font-size"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const values = { ...DEFAULT_INTERFACE, fontSize: BASE_FONT_SIZE.maximum };
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, typography: values }
  });
  assertNaturalLog(saved.logs.at(-1).message);
  const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assert.equal(applied.appearance.typography.uiScale, initial.appearance.typography.uiScale);
  const resetSize = { ...values, fontSize: BASE_FONT_SIZE.initial };
  const reset = application.setAppearance({
    expectedRevision: applied.appearanceRevision,
    value: { ...applied.appearance, typography: resetSize }
  });
  assert.deepEqual(reset.appearance.typography, resetSize);
  assert.equal(reset.logs.at(-1).message.id, "log.interface.saved");
  assertNaturalLog(reset.logs.at(-1).message);
  const resetApplied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: reset.appearanceRevision, values: resetSize });
  assert.equal(resetApplied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(resetApplied.logs.at(-1).message);
  assert.equal(isInterfaceValues({ ...values, fontSize: BASE_FONT_SIZE.maximum + BASE_FONT_SIZE.step }), false);
});

test(messages.logText("test.settings.interface-numeric-font"), () => {
  const application = createApplication(fixtureVersion);
  for (const numericFont of [...NUMERIC_FONT_MODES, `${NUMERIC_FONT_PREFIX}Inter`]) {
    const initial = application.snapshot();
    const values = { ...initial.appearance.typography, numericFont };
    const saved = application.setAppearance({
      expectedRevision: initial.appearanceRevision,
      value: { ...initial.appearance, typography: values }
    });
    const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
    assert.equal(applied.appearance.typography.numericFont, numericFont);
    if (initial.appearance.typography.numericFont !== numericFont) assertNaturalLog(applied.logs.at(-1).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, numericFont: NUMERIC_FONT_PREFIX }), false);
});

test(messages.logText("test.settings.interface-density"), () => {
  const application = createApplication(fixtureVersion);
  for (const density of UI_DENSITIES) {
    const initial = application.snapshot();
    const values = { ...initial.appearance.typography, density };
    const saved = application.setAppearance({
      expectedRevision: initial.appearanceRevision,
      value: { ...initial.appearance, typography: values }
    });
    const applied = application.confirmInterface({ presentation: DEFAULT_PRESENTATION, sidebar: sidebarObserved, revision: saved.appearanceRevision, values });
    assert.deepEqual(restoreAppearance(applied.appearance), applied.appearance);
    if (initial.appearance.typography.density !== density) assertNaturalLog(applied.logs.at(-1).message);
  }
  assert.equal(isInterfaceValues({ ...DEFAULT_INTERFACE, density: null }), false);
});

function changeSidebar(application, change) {
  const before = application.snapshot();
  return application.setAppearance({
    expectedRevision: before.appearanceRevision,
    value: {
      ...before.appearance,
      sidebar: { ...before.appearance.sidebar, ...change }
    }
  });
}

function observeSidebar(application, snapshot, change = {}) {
  return application.confirmInterface({
    revision: snapshot.appearanceRevision,
    values: snapshot.appearance.typography,
    presentation: snapshot.appearance.presentation,
    sidebar: { ...sidebarObserved, ...change }
  });
}

test(messages.logText("test.settings.sidebar-width"), () => {
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const width = SIDEBAR_WIDTH.choices.at(-1);
  const saved = changeSidebar(application, { width });
  assert.equal(saved.logs.at(-1).message.id, "log.interface.saved");
  assertNaturalLog(saved.logs.at(-1).message);
  assert.deepEqual(observeSidebar(application, initial), saved);
  const failed = observeSidebar(application, saved, { width: false });
  assert.equal(failed.logs.at(-1).message.id, "log.interface.failed");
  assert.deepEqual(observeSidebar(application, saved, { width: false }), failed);
  const applied = observeSidebar(application, saved, { width });
  assert.equal(applied.logs.at(-1).message.id, "log.sidebar.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  assert.deepEqual(observeSidebar(application, saved, { width }), applied);
  assert.deepEqual(restoreAppearance(JSON.parse(JSON.stringify(saved.appearance))), saved.appearance);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, width: 0 }), false);
  const { sidebar, ...legacy } = DEFAULT_APPEARANCE;
  assert.deepEqual(restoreAppearance(legacy).sidebar, sidebar);
  assert.deepEqual(restoreSidebar({}), DEFAULT_SIDEBAR);
});

test(messages.logText("test.settings.sidebar-placement"), () => {
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { placement: "right" });
  assert.equal(saved.appearance.sidebar.placement, "right");
  const applied = observeSidebar(application, saved);
  assert.equal(applied.logs.at(-1).message.id, "log.sidebar.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, placement: "invalid" }), false);
});

test(messages.logText("test.settings.sidebar-mode"), () => {
  const application = createApplication(fixtureVersion);
  const width = SIDEBAR_WIDTH.choices.at(-1);
  const saved = changeSidebar(application, { mode: "icons", width });
  const applied = observeSidebar(application, saved, { width: null });
  assert.equal(applied.logs.at(-1).message.id, "log.sidebar.applied");
  const expanded = changeSidebar(application, { mode: "labels" });
  const observed = observeSidebar(application, expanded, { width });
  assert.ok(observed.logs.some(({ message }) => message.id === "log.sidebar.applied" && message.params.setting.id === "ui.sidebar.width"));
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, mode: "invalid" }), false);
});

test(messages.logText("test.settings.sidebar-collapse"), () => {
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { autoCollapse: true });
  const contracted = observeSidebar(application, saved, { width: null, mode: null });
  assert.equal(contracted.appearance.sidebar.mode, DEFAULT_SIDEBAR.mode);
  assert.equal(contracted.logs.at(-1).message.id, "log.sidebar.applied");
  const expanded = observeSidebar(application, saved);
  assert.deepEqual(expanded.logs, contracted.logs);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, autoCollapse: 1 }), false);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: true }), false);
  assert.deepEqual(restoreSidebar({ ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: true }), { ...DEFAULT_SIDEBAR, mode: "icons", autoCollapse: false });
  const compact = changeSidebar(application, { mode: "icons", autoCollapse: false });
  const changes = compact.logs.slice(expanded.logs.length);
  assert.equal(compact.appearance.sidebar.autoCollapse, false);
  assert.ok(changes.some(({ message }) => message.id === "log.interface.saved" && message.params.setting.id === "ui.sidebar.mode"));
  assert.ok(changes.some(({ message }) => message.id === "log.interface.saved" && message.params.setting.id === "ui.sidebar.autoCollapse"));
  for (const { message } of changes) assertNaturalLog(message);

  const applied = observeSidebar(application, compact, { width: null });
  assert.ok(applied.logs.slice(compact.logs.length).some(({ message }) => message.id === "log.sidebar.applied" && message.params.setting.id === "ui.sidebar.autoCollapse"));
  assert.deepEqual(restoreAppearance(applied.appearance), applied.appearance);
});

test(messages.logText("test.settings.sidebar-order"), () => {
  const { DEFAULT_PAGE_ORDER, restorePageOrder, moveSidebarItem } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const order = [...DEFAULT_PAGE_ORDER].reverse();
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { order });
  assert.deepEqual(saved.appearance.sidebar.order, order);
  assertNaturalLog(observeSidebar(application, saved).logs.at(-1).message);
  assert.deepEqual(restoreSidebar({
    order: [...order, order[0], "obsolete"]
  }).order, order);
  assert.deepEqual(restorePageOrder([order[0]]), [order[0], ...DEFAULT_PAGE_ORDER.filter((page) => page !== order[0])]);
  const [first, ...following] = DEFAULT_PAGE_ORDER;
  const moved = moveSidebarItem(DEFAULT_PAGE_ORDER, first, DEFAULT_PAGE_ORDER.length - 1);
  assert.deepEqual(moved, [...following, first]);
  assert.deepEqual(moveSidebarItem(moved, first, 0), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, -1), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, DEFAULT_PAGE_ORDER.length), DEFAULT_PAGE_ORDER);
  assert.equal(moveSidebarItem(DEFAULT_PAGE_ORDER, first, 0), DEFAULT_PAGE_ORDER);
  const withHidden = changeSidebar(application, {
    hidden: [first],
    order: moved
  });
  assert.deepEqual(withHidden.appearance.sidebar.hidden, [first]);
  assert.deepEqual(withHidden.appearance.sidebar.order, moved);
  assertNaturalLog(observeSidebar(application, withHidden).logs.at(-1).message);
  assert.equal(isSidebarValues({
    ...DEFAULT_SIDEBAR,
    order: [order[0], order[0], order[0]]
  }), false);
});

test(messages.logText("test.settings.sidebar-hidden"), () => {
  const { DEFAULT_PAGE_ORDER, visiblePages, isHideablePage } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const hideable = DEFAULT_PAGE_ORDER.filter(isHideablePage);
  const protectedPages = DEFAULT_PAGE_ORDER.filter((page) => !isHideablePage(page));
  assert.deepEqual(protectedPages, ["settings"]);
  assert.throws(() => changeSidebar(application, { hidden: DEFAULT_PAGE_ORDER }), errorId("error.invalid.request"));
  assert.deepEqual(application.snapshot(), initial);

  const saved = changeSidebar(application, { hidden: hideable });
  assert.equal(saved.page, initial.page);
  assert.deepEqual(visiblePages(saved.appearance.sidebar), protectedPages);
  assert.deepEqual(visiblePages({ ...saved.appearance.sidebar, hidden: DEFAULT_PAGE_ORDER }), protectedPages);
  assertNaturalLog(observeSidebar(application, saved).logs.at(-1).message);
  assert.ok(SEARCH_TARGETS.some(({ page, label }) => page === "settings" && label === "ui.settings"));
  assert.deepEqual(restoreSidebar({
    hidden: ["obsolete", ...DEFAULT_PAGE_ORDER, ...DEFAULT_PAGE_ORDER]
  }).hidden, hideable);
  const legacy = {
    ...saved.appearance,
    sidebar: { ...saved.appearance.sidebar, hidden: DEFAULT_PAGE_ORDER }
  };
  assert.deepEqual(restoreAppearance(legacy), saved.appearance);
  assert.equal(isSidebarValues({ ...DEFAULT_SIDEBAR, hidden: protectedPages }), false);
  assert.equal(isSidebarValues({
    ...DEFAULT_SIDEBAR,
    hidden: ["obsolete"]
  }), false);
});

test(messages.logText("test.settings.sidebar-favorites"), () => {
  const { FAVORITE_DESTINATIONS, moveSidebarItem } = load(join(root, "src/config/settings/interface/sidebar.js"));
  const favorites = FAVORITE_DESTINATIONS.map(({ id }) => id);
  const application = createApplication(fixtureVersion);
  const saved = changeSidebar(application, { favorites });
  assert.deepEqual(saved.appearance.sidebar.favorites, favorites);
  assertNaturalLog(observeSidebar(application, saved).logs.at(-1).message);
  assert.deepEqual(restoreSidebar({
    favorites: [...favorites, favorites[0], "obsolete"]
  }).favorites, favorites);
  assert.equal(isSidebarValues({
    ...DEFAULT_SIDEBAR,
    favorites: [favorites[0], favorites[0]]
  }), false);
  for (const { intent } of FAVORITE_DESTINATIONS) assert.equal(isNavigationIntent(intent), true);
  for (const { id, label } of SETTINGS_CATEGORIES) assert.ok(SEARCH_TARGETS.some((target) => target.category === id && target.label === label));
  assert.equal(new Set(SEARCH_TARGETS.map(({ target }) => target)).size, SEARCH_TARGETS.length);
  const [first, ...following] = favorites;
  const reordered = moveSidebarItem(favorites, first, favorites.length - 1);
  const moved = changeSidebar(application, { favorites: reordered });
  assert.deepEqual(moved.appearance.sidebar.favorites, [...following, first]);
  assertNaturalLog(observeSidebar(application, moved).logs.at(-1).message);
  assert.deepEqual(restoreSidebar({ favorites: reordered }).favorites, reordered);
  const removed = changeSidebar(application, {
    favorites: []
  });
  assert.deepEqual(removed.appearance.sidebar.favorites, []);
});

test(messages.logText("test.settings.initial-navigation"), async () => {
  const { initialNavigation, NAVIGATION_DESTINATIONS, isNavigationDestination } = load(join(root, "src/config/ui/navigation/navigation-pages.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const preferences = createDesktopSettings(createSettings(database));
    for (const { id, intent } of NAVIGATION_DESTINATIONS) {
      const state = initialNavigation(id);
      assert.equal(isNavigationDestination(id), true);
      assert.equal(state.page, typeof intent === "string" ? intent : intent.page);
    }
    assert.equal(isNavigationDestination("unregistered"), false);
    const updated = await preferences.update({ key: "startupPage", expectedRevision: INITIAL_SETTING_REVISION, value: "settings:theme" });
    const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences);
    assert.equal(application.snapshot().settingsCategory, "theme");
    assert.throws(() => application.confirmStartupNavigation({ page: "jobs", category: "general" }), errorId("error.desktop.apply"));
    application.confirmStartupNavigation({ page: "settings", category: "theme" });
    assert.equal(preferences.snapshot().startupPage.application.status, "applied");
    assert.equal(preferences.snapshot().startupPage.record.revision, updated.record.revision);
    assert.equal(isRequest("ready", {
      version: CONTRACT_VERSION,
      input: { page: "settings", category: "theme" }
    }), true);
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.restore-navigation"), async () => {
  const { NAVIGATION_STATE_STORAGE } = load(join(root, "src/config/settings/desktop/navigation-state.js"));
  const database = openDatabase(MEMORY_DATABASE);
  try {
    const settings = createSettings(database);
    const preferences = createDesktopSettings(settings);
    await preferences.update({ key: "startupPage", expectedRevision: INITIAL_SETTING_REVISION, value: "jobs" });
    await preferences.update({ key: "restorePage", expectedRevision: INITIAL_SETTING_REVISION, value: true });
    for (const page of /** @type {const} */ (["jobs", "logs", "settings"])) {
      const state = /** @type {const} */ ({ page, category: "theme" });
      settings.writeTyped(NAVIGATION_STATE_STORAGE, state);
      const application = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
      assert.equal(application.snapshot().page, page);
      assert.equal(application.snapshot().settingsCategory, state.category);
      application.confirmStartupNavigation(state);
      assert.equal(preferences.snapshot().restorePage.application.effective, true);
    }
    settings.write(NAVIGATION_STATE_STORAGE.key, { page: "obsolete", category: "theme" });
    assert.equal(settings.readTyped(NAVIGATION_STATE_STORAGE), null);
    const fallback = createApplication(fixtureVersion, DEFAULT_APPEARANCE, undefined, undefined, undefined, preferences, undefined, undefined, undefined, settings.readTyped(NAVIGATION_STATE_STORAGE));
    assert.equal(fallback.snapshot().page, "jobs");
  } finally {
    database.close();
  }
});

test(messages.logText("test.settings.presentation"), () => {
  const baseAppearance = { ...DEFAULT_APPEARANCE };
  delete baseAppearance.presentation;
  const { pauseInactive, syncReducedMotion, ...legacyPresentation } = DEFAULT_PRESENTATION;
  assert.equal(pauseInactive, false);
  assert.equal(syncReducedMotion, true);
  assert.deepEqual(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: true }
  })?.presentation, { ...DEFAULT_PRESENTATION, pauseInactive: true });
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, syncReducedMotion: "yes" }
  }), null);
  assert.deepEqual(restoreAppearance({ ...DEFAULT_APPEARANCE, presentation: legacyPresentation }), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues(legacyPresentation), false);
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...legacyPresentation, pauseInactive: "yes" }
  }), null);
  assert.equal(DEFAULT_PRESENTATION.scrollbars, "always");
  assert.equal(restoreAppearance({
    ...DEFAULT_APPEARANCE,
    presentation: { ...DEFAULT_PRESENTATION, scrollbars: "auto" }
  })?.presentation.scrollbars, "auto");
  assert.deepEqual(restoreAppearance(baseAppearance), DEFAULT_APPEARANCE);
  assert.equal(isPresentationValues({ ...DEFAULT_PRESENTATION, statusBar: "yes" }), false);
  const presentation = { ...DEFAULT_PRESENTATION, statusBar: true, pauseInactive: true, syncReducedMotion: false };
  const path = join(root, "presentation.sqlite");
  let database = openDatabase(path);
  try {
    const settings = createSettings(database);
    settings.write(APPEARANCE_STORAGE.key, { ...DEFAULT_APPEARANCE, presentation: legacyPresentation });
    assert.deepEqual(settings.readTyped(APPEARANCE_STORAGE), DEFAULT_APPEARANCE);
    settings.writeTyped(APPEARANCE_STORAGE, { ...DEFAULT_APPEARANCE, presentation });
    database.close();
    database = openDatabase(path);
    assert.deepEqual(createSettings(database).readTyped(APPEARANCE_STORAGE).presentation, presentation);
  } finally {
    database.close();
  }

  const application = createApplication(fixtureVersion);
  const initial = application.snapshot();
  const saved = application.setAppearance({
    expectedRevision: initial.appearanceRevision,
    value: { ...initial.appearance, presentation }
  });
  assert.equal(saved.logs.at(-1).message.id, "log.interface.saved");
  for (const id of ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"]) {
    const log = saved.logs.find((entry) => entry.message.id === "log.interface.saved" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }
  const observed = { revision: saved.appearanceRevision, values: DEFAULT_INTERFACE, sidebar: sidebarObserved, presentation };
  assert.deepEqual(application.confirmInterface({ ...observed, revision: initial.appearanceRevision }), saved);
  const applied = application.confirmInterface(observed);
  assert.equal(applied.logs.at(-1).message.id, "log.interface.applied");
  assertNaturalLog(applied.logs.at(-1).message);
  for (const id of ["ui.interface.pauseInactive", "ui.interface.syncReducedMotion"]) {
    const log = applied.logs.find((entry) => entry.message.id === "log.interface.applied" && entry.message.params?.setting?.id === id);
    assert.ok(log);
    assertNaturalLog(log.message);
  }
  assert.deepEqual(application.confirmInterface(observed), applied);
});

test(messages.logText("test.settings.motion-scale"), () => {
  const { ANIMATION_SPEEDS, motionScale, motionSuppressed, isAnimationSpeed } = load(join(root, "src/config/settings/interface/presentation.js"));
  for (const speed of ANIMATION_SPEEDS) {
    assert.equal(isAnimationSpeed(speed), true);
    assert.equal(motionScale({ uiAnimations: true, animationSpeed: speed }), 1 / speed);
    assert.equal(motionScale({ uiAnimations: false, animationSpeed: speed }), 0);
    assert.equal(motionScale({ uiAnimations: true, animationSpeed: speed }, true), 0);
  }
  assert.equal(isAnimationSpeed(0), false);
  let systemReduced = false;
  const { nativeMotionScale } = injected("src/app/lifecycle/windows/presentation/system-motion.js", {
    electron: {
      systemPreferences: {
        getAnimationSettings: () => ({ prefersReducedMotion: systemReduced })
      }
    }
  });
  for (const pauseInactive of [false, true]) {
    for (const syncReducedMotion of [false, true]) {
      for (const active of [false, true]) {
        for (const reducedMotion of [false, true]) {
          const suppressed = (pauseInactive && !active) || (syncReducedMotion && reducedMotion);
          systemReduced = reducedMotion;
          const preferences = { ...DEFAULT_PRESENTATION, pauseInactive, syncReducedMotion };
          assert.equal(nativeMotionScale(preferences, active), suppressed ? 0 : 1);
          assert.equal(nativeMotionScale({ ...preferences, uiAnimations: false }, active), 0);
          assert.equal(motionSuppressed({ pauseInactive, syncReducedMotion }, active, reducedMotion), suppressed);
          assert.equal(motionScale({ uiAnimations: false, animationSpeed: 1 }, suppressed), 0);
          assert.equal(motionScale({ uiAnimations: true, animationSpeed: 1 }, suppressed), suppressed ? 0 : 1);
        }
      }
    }
  }
});

test(messages.logText("test.settings.splash-motion"), async () => {
  const relative = "src/ui/client/images/splash-gif.ts";
  const filename = join(root, relative.replace(/\.ts$/u, ".js"));
  mkdirSync(dirname(filename), { recursive: true });
  writeFileSync(filename, ts.transpileModule(readFileSync(requirePath(relative), "utf8"), { compilerOptions }).outputText);
  const require = createRequire(filename);
  const moduleExports = {};
  let reduced = true;
  /** @type {{ started?: () => void; motionChanged?: () => void }} */
  const callbacks = {};
  let closed = false;
  let nextTimer = 0;
  const timers = new Map();
  const drawn = [];
  const events = [];
  const canvas = {
    width: 0,
    height: 0,
    getContext: () => ({
      clearRect() {},
      drawImage: (frame) => drawn.push(frame.index)
    })
  };
  const substitutions = {
    "../icons/crop": {
      drawIconCrop: () => true
    },
    "../icons/gif": {
      openGif: async () => ({
        metadata: { width: 1, height: 1, frameCount: 2 },
        decoder: {
          tracks: {
            selectedTrack: { repetitionCount: 0 }
          },
          close: () => {
            closed = true;
          }
        }
      }),
      decodeTimedGifFrame: async (_source, index) => ({
        duration: 100000,
        bitmap: {
          index,
          close() {}
        }
      })
    },
    "../presentation/system-motion": {
      readReducedMotion: () => reduced,
      subscribeReducedMotion: (callback) => {
        callbacks.motionChanged = callback;
        return () => {
          callbacks.motionChanged = undefined;
        };
      }
    }
  };
  const mockWindow = {
    setTimeout: (callback) => {
      timers.set(++nextTimer, callback);
      return nextTimer;
    },
    clearTimeout: (id) => timers.delete(id),
    addEventListener() {},
    removeEventListener() {}
  };
  compileFunction(readFileSync(filename, "utf8"), ["exports", "require", "window", "document"])(moduleExports, (name) => Object.hasOwn(substitutions, name) ? substitutions[name] : require(name), mockWindow, {
    createElement: () => canvas
  });
  const { prepareSplashGif } = /** @type {typeof import("../../../src/ui/client/images/splash-gif.js")} */ (moduleExports);
  const api = /** @type {import("../../../src/config/ipc/contract.js").SplashApi} */ (/** @type {unknown} */ ({
    onStart: (callback) => {
      callbacks.started = callback;
      return () => {
        callbacks.started = undefined;
      };
    },
    playback: (result) => events.push(result)
  }));
  const { SPLASH_PLAYBACK } = load(join(root, "src/config/ipc/channels.js"));
  const player = await prepareSplashGif([], 1, "infinite", api, true);
  assert.ok(callbacks.started);
  callbacks.started();
  assert.deepEqual(drawn, [0]);
  assert.equal(timers.size, 0);
  assert.deepEqual(events, []);
  reduced = false;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 1);
  assert.deepEqual(events, [SPLASH_PLAYBACK.started]);
  const [id, callback] = timers.entries().next().value;
  timers.delete(id);
  callback();
  await new Promise((resolve) => setImmediate(resolve));
  assert.deepEqual(drawn, [0, 1]);
  reduced = true;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 0);
  reduced = false;
  assert.ok(callbacks.motionChanged);
  callbacks.motionChanged();
  assert.equal(timers.size, 1);
  assert.deepEqual(events, [SPLASH_PLAYBACK.started]);
  player.close();
  assert.equal(timers.size, 0);
  assert.equal(closed, true);
  assert.equal(callbacks.started, undefined);
  assert.equal(callbacks.motionChanged, undefined);
});

test(messages.logText("test.settings.native-fade"), async () => {
  const { fade } = load(join(root, "src/app/lifecycle/windows/presentation/animation.js"));
  const values = [];
  const window = {
    isDestroyed: () => false,
    setOpacity: (value) => values.push(value)
  };
  assert.equal(await fade(window, 0, 1, 0), true);
  assert.equal(values.at(-1), 1);
  assert.equal(await fade(window, 0, 1, 0, () => false), false);
  assert.equal(values.length, 1);
  assert.equal(await fade(window, 0, 1, 100, undefined, () => true), true);
  assert.equal(values.at(-1), 1);
  await assert.rejects(() => fade({
    ...window,
    setOpacity: () => {
      throw new ApplicationFailure({ id: "error.desktop.apply" });
    }
  }, 0, 1, 0), errorId("error.desktop.apply"));
});

test(messages.logText("test.settings.splash-contract"), () => {
  const { fitSplashSize, splashLogoSize, splashCropTarget, splashFrameDelay, splashGifPasses } = load(join(root, "src/config/settings/splash/splash.js"));
  const { isAppearance } = load(join(root, "src/config/settings/appearance/appearance.js"));
  const { appearanceMessages } = load(join(root, "src/config/settings/appearance/appearance-log.js"));
  const { splashSize, splashImage, splashBackgroundMode, splashBackgroundColor, splashBackgroundImage, splashGifSpeed, splashGifRepetition, ...legacy } = DEFAULT_APPEARANCE;

  assert.deepEqual(restoreAppearance(legacy), DEFAULT_APPEARANCE);
  assert.deepEqual(fitSplashSize({ width: 4000, height: 2000 }, { x: -1920, y: 0, width: 1920, height: 1080 }), { width: 1920, height: 960 });
  assert.deepEqual(fitSplashSize({ width: 300, height: 450 }, { x: 0, y: 0, width: 1920, height: 1080 }), { width: 300, height: 450 });
  assert.equal(splashLogoSize({ width: 300, height: 450 }), splashLogoSize({ width: 450, height: 300 }));
  const { cropGeometry, constrainCrop, INITIAL_CROP } = load(join(root, "src/config/settings/image/icon-crop.js"));
  const landscape = splashCropTarget({ width: 640, height: 320 });
  const portrait = splashCropTarget({ width: 320, height: 640 });
  assert.deepEqual(landscape, { width: 256, height: 128 });
  assert.deepEqual(portrait, { width: 128, height: 256 });
  assert.equal(cropGeometry({ width: 640, height: 320 }, INITIAL_CROP, landscape).width, landscape.width);
  assert.equal(cropGeometry({ width: 640, height: 320 }, INITIAL_CROP, landscape).height, landscape.height);
  const rotated = { ...INITIAL_CROP, rotation: 90, offsetX: 1000, offsetY: 1000 };
  const geometry = cropGeometry({ width: 320, height: 640 }, rotated, landscape);
  assert.ok(Math.abs(geometry.width - 128) < Number.EPSILON * 1024);
  assert.ok(Math.abs(geometry.height - 256) < Number.EPSILON * 1024);
  const constrained = constrainCrop({ width: 320, height: 640 }, rotated, landscape);
  assert.ok(Math.abs(constrained.offsetX) < Number.EPSILON * 1024);
  assert.ok(Math.abs(constrained.offsetY) < Number.EPSILON * 1024);
  assert.equal(splashFrameDelay(240000, 2), 120);
  assert.equal(splashFrameDelay(60000, 0.5), 120);
  assert.equal(splashGifPasses("source", 2), 3);
  assert.equal(splashGifPasses("source", Infinity), Infinity);
  assert.equal(splashGifPasses("infinite", 0), Infinity);
  assert.equal(splashGifPasses(1, 9), 1);
  assert.equal(splashGifPasses(3, 0), 3);

  const changed = {
    ...DEFAULT_APPEARANCE,
    splashSize: { width: 360, height: 540 },
    splashBackgroundMode: "color",
    splashBackgroundColor: "#123456",
    splashGifSpeed: 1.5,
    splashGifRepetition: 3
  };
  assert.ok(isAppearance(changed));
  assert.deepEqual(restoreAppearance(changed), changed);
  for (const invalid of [
    {
      splashSize: { width: 0, height: 10 }
    },
    { splashGifSpeed: Infinity },
    { splashGifSpeed: 0 },
    { splashGifRepetition: 0 },
    { splashGifRepetition: 1.5 },
    { splashBackgroundMode: "image" },
    { splashBackgroundColor: "invalid" }
  ]) {
    assert.equal(isAppearance({ ...changed, ...invalid }), false);
  }
  const logged = appearanceMessages(DEFAULT_APPEARANCE, changed, process.platform);
  assert.deepEqual(logged.map(({ id }) => id), ["log.splash.size.saved", "log.splash.background.color.saved", "log.splash.background.color.value", "log.splash.gif.speed.saved", "log.splash.gif.repetition.count.saved"]);
  for (const message of logged) assertNaturalLog(message);
  assert.deepEqual(appearanceMessages(changed, changed, process.platform), []);
  assert.ok(isRequest("splashImageRead", { version: CONTRACT_VERSION, input: "splashImage" }));
  assert.equal(isRequest("splashImageRead", { version: CONTRACT_VERSION, input: "backgroundImage" }), false);
  assert.equal(isRequest("splashImageChunk", {
    version: CONTRACT_VERSION,
    input: { field: "backgroundImage", id: "invalid", offset: 0 }
  }), false);
});

test("exit confirmation serializes requests and preserves the session on cancellation", async () => {
  const { createExitConfirmation } = load(join(root, "src/app/lifecycle/exit-confirmation.js"));
  let enabled = false;
  let stopping = false;
  let accepted = false;
  let confirmations = 0;
  let exits = 0;
  const logs = [];
  const errors = [];
  const controller = createExitConfirmation({
    enabled: () => enabled,
    stopping: () => stopping,
    confirm: async () => {
      confirmations++;
      return accepted;
    },
    exit: () => exits++,
    log: (id) => logs.push(id),
    failure: (error) => errors.push(error)
  });

  await controller.request();
  assert.equal(exits, 1);
  assert.equal(confirmations, 0);
  enabled = true;
  await Promise.all([controller.request(), controller.request()]);
  assert.equal(confirmations, 1);
  assert.equal(exits, 1);
  accepted = true;
  await controller.request();
  assert.equal(exits, 2);
  stopping = true;
  await controller.request();
  assert.equal(confirmations, 2);
  assert.deepEqual(logs, ["log.app.quit.requested", "log.app.quit.cancelled", "log.app.quit.confirmed"]);
  assert.deepEqual(errors, []);
});

test("exit confirmation discards a late response after shutdown and reports dialog failure", async () => {
  const { createExitConfirmation } = load(join(root, "src/app/lifecycle/exit-confirmation.js"));
  let stopping = false;
  let rejectDialog = false;
  let exits = 0;
  const logs = [];
  const errors = [];
  const failure = new Error();
  const controller = createExitConfirmation({
    enabled: () => true,
    stopping: () => stopping,
    confirm: async () => {
      if (rejectDialog) throw failure;
      return true;
    },
    exit: () => exits++,
    log: (id) => logs.push(id),
    failure: (error) => errors.push(error)
  });

  const request = controller.request();
  stopping = true;
  await request;
  assert.equal(exits, 0);
  assert.deepEqual(logs, []);
  stopping = false;
  rejectDialog = true;
  await controller.request();
  assert.deepEqual(errors, [failure]);
  assert.equal(exits, 0);
});

test(messages.logText("test.settings.confirmation-dialog"), async () => {
  const { CONFIRMATION_ACTIONS, CONFIRMATION_STYLES, DEFAULT_CONFIRMATION_STYLE, CONFIRMATION_DIALOG } = load(join(root, "src/config/app/desktop/dialog.js"));
  const { confirmationContent, createConfirmationBroker, showNativeConfirmation } = load(join(root, "src/app/ipc/services/confirmation.js"));
  let style = DEFAULT_CONFIRMATION_STYLE;
  const requests = [];
  const nativeRequests = [];
  const broker = createConfirmationBroker({
    style: () => style,
    native: async (content) => {
      nativeRequests.push(content);
      return true;
    },
    send: (request) => requests.push(request)
  });
  const flush = () => new Promise((resolve) => setImmediate(resolve));
  assert.equal(DEFAULT_CONFIRMATION_STYLE, "application");
  assert.deepEqual(CONFIRMATION_STYLES, ["application", "system"]);

  for (const action of Object.keys(CONFIRMATION_ACTIONS)) {
    for (const language of LANGUAGES) {
      const content = confirmationContent(language, action);
      const definition = CONFIRMATION_ACTIONS[action];
      assert.equal(content.message, translate(language, { id: definition.message }));
      assert.equal(content.accept, translate(language, { id: definition.accept }));
      assert.equal(content.cancel, translate(language, { id: "ui.cancel" }));
      if ("detail" in definition) assert.equal(content.detail, translate(language, { id: definition.detail }));
    }
  }

  const content = confirmationContent(DEFAULT_APPEARANCE.language, "quit");
  const first = broker.request(content);
  const second = broker.request(content);
  await flush();
  assert.equal(requests.length, 1);
  const firstId = requests[0].id;
  assert.equal(broker.respond({ id: firstId + 1, accepted: true }), false);
  assert.equal(broker.respond({ id: firstId, accepted: false }), true);
  assert.equal(await first, false);
  await flush();
  assert.equal(requests.length, 2);
  const secondId = requests[1].id;
  assert.equal(broker.respond({ id: firstId, accepted: true }), false);
  assert.equal(broker.respond({ id: secondId, accepted: true }), true);
  assert.equal(await second, true);

  const failed = broker.request(content);
  await flush();
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: null }), true);
  await assert.rejects(failed, errorId("error.app.confirmation.unavailable"));
  const interrupted = broker.request(content);
  await flush();
  broker.invalidate();
  await assert.rejects(interrupted, errorId("error.app.confirmation.unavailable"));
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: true }), false);

  style = "system";
  const requestCount = requests.length;
  assert.equal(await broker.request(content), true);
  assert.deepEqual(nativeRequests, [content]);
  assert.equal(requests.length, requestCount);
  const observedOptions = [];
  const native = {
    showMessageBox: async (options) => {
      observedOptions.push(options);
      return { response: CONFIRMATION_DIALOG.cancel };
    }
  };
  assert.equal(await showNativeConfirmation(native, null, content), false);
  assert.equal(observedOptions.length, 1);
  const [options] = observedOptions;
  assert.ok(options);
  assert.deepEqual(options.buttons, [content.cancel, content.accept]);
  assert.equal(options.defaultId, CONFIRMATION_DIALOG.cancel);
  assert.equal(options.cancelId, CONFIRMATION_DIALOG.cancel);

  style = "application";
  const pending = broker.request(content);
  await flush();
  broker.dispose();
  assert.equal(await pending, false);
  assert.equal(await broker.request(content), false);
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: true }), false);
});

const { selectRelease, compareProductVersions, RELEASE_WEB, artifactNames } = load(join(root, "src/config/settings/updates/release.js"));
const { listReleases, ReleaseRequestFailure } = /** @type {typeof import("../../../src/app/startup/updates/github.js")} */ (load(join(root, "src/app/startup/updates/github.js")));
const { downloadAsset, cachedAsset, updateCacheDirectory, pruneUpdateCache, removeLegacyDownloads } = load(join(root, "src/app/startup/updates/download.js"));
const { createReleaseNotes } = load(join(root, "src/app/startup/updates/notes.js"));
const fixtureDigest = "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";

function updateRelease(version, arch = "x64") {
  const name = `Ousia-${version}-Windows-${arch}.exe`;
  return {
    tag_name: `v${version}`,
    draft: false,
    prerelease: version.includes("-rc."),
    assets: [
      { name, state: "uploaded", size: 3, digest: `sha256:${fixtureDigest}`, browser_download_url: `${RELEASE_WEB}/download/v${version}/${name}` }
    ]
  };
}

test("update selection uses numeric version precedence and distribution compatibility", () => {
  const releases = [
    updateRelease("0.1.1-rc.4.9"),
    updateRelease("0.1.1-rc.4.14"),
    updateRelease("0.1.1-rc.4.15", "arm64"),
    { ...updateRelease("0.1.1-rc.5"), draft: true },
    updateRelease("0.1.0")
  ];
  assert.equal(compareProductVersions("0.1.1-rc.4.10", "0.1.1-rc.4.9"), 1);
  assert.equal(selectRelease(releases, "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.4.14");
  assert.equal(selectRelease(releases, "0.1.1-rc.4.13", "stable", "win32", "x64"), null);
  assert.equal(selectRelease([...releases, updateRelease("0.1.1")], "0.1.1-rc.4.13", "stable", "win32", "x64")?.version, "0.1.1");
  assert.equal(selectRelease(releases, "0.1.1-rc.4.14", "rc", "win32", "x64"), null);
  const mixed = [...releases, updateRelease("0.1.1")];
  assert.equal(selectRelease(mixed, "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.4.14");
  assert.equal(selectRelease(mixed, "0.1.1-rc.4.13", "all", "win32", "x64")?.version, "0.1.1");
  assert.equal(selectRelease([...mixed, updateRelease("0.1.2-rc.1")], "0.1.1-rc.4.13", "all", "win32", "x64")?.version, "0.1.2-rc.1");
  assert.equal(selectRelease([updateRelease("0.1.1")], "0.1.1-rc.4.13", "rc", "win32", "x64"), null);
  assert.equal(selectRelease(mixed, "0.1.1", "all", "win32", "x64"), null);
  assert.ok(compareProductVersions("0.1.1-rc.5.3", "0.1.1-rc.5.2") > 0);
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.3")], "0.1.1-rc.5.2", "all", "win32", "x64")?.version, "0.1.1-rc.5.3");
  assert.equal(compareProductVersions("0.1.1-rc.5", "0.1.1-rc.4.13"), 1);
  assert.ok(compareProductVersions("0.1.1-rc.5.1", "0.1.1-rc.5") > 0);
  assert.ok(compareProductVersions("0.1.1-rc.5.2", "0.1.1-rc.5.1") > 0);
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.2")], "0.1.1-rc.5.1", "rc", "win32", "x64")?.version, "0.1.1-rc.5.2");
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.1")], "0.1.1-rc.5", "rc", "win32", "x64")?.version, "0.1.1-rc.5.1");
  assert.equal(selectRelease([updateRelease("0.1.1-rc.5.1")], "0.1.1-rc.5", "stable", "win32", "x64"), null);
  assert.equal(selectRelease([...releases.filter((release) => !release.draft), updateRelease("0.1.1-rc.5")], "0.1.1-rc.4.13", "rc", "win32", "x64")?.version, "0.1.1-rc.5");
  assert.equal(selectRelease([...releases, updateRelease("0.1.1-rc.5")], "0.1.1-rc.5", "rc", "win32", "x64"), null);
});

test("update discovery follows pagination and preserves rate-limit deadlines", async () => {
  const pages = [];
  const releases = await listReleases(async (url) => {
    pages.push(url.searchParams.get("page"));
    return Response.json([pages.length], { headers: pages.length === 1 ? { link: '<https://api.github.com/example>; rel="next"' } : {} });
  }, new AbortController().signal);
  assert.deepEqual(pages, ["1", "2"]);
  assert.deepEqual(releases, [1, 2]);
  await assert.rejects(listReleases(async () => new Response(null, {
    status: 429,
    headers: { "retry-after": "3600" }
  }), new AbortController().signal), (error) => error instanceof ReleaseRequestFailure && error.retryAt !== null && error.retryAt >= Date.now() + 3599000);
});

test("update acquisition verifies bytes and removes rejected transfers", async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-test-"));
  try {
    const asset = selectRelease([updateRelease("0.1.1-rc.4.14")], "0.1.1-rc.4.13", "rc", "win32", "x64").assets[0];
    const signal = new AbortController().signal;
    const path = await downloadAsset(async () => new Response("abc"), asset, directory, signal, () => {}, () => {});
    assert.equal(readFileSync(path, "utf8"), "abc");
    await assert.rejects(downloadAsset(async () => new Response("abd"), asset, directory, signal, () => {}, () => {}));
    await assert.rejects(downloadAsset(async () => new Response(null, {
      status: 302,
      headers: { location: "https://example.invalid/artifact" }
    }), asset, directory, signal, () => {}, () => {}));
    const controller = new AbortController();
    controller.abort();
    await assert.rejects(downloadAsset(async () => new Response("abc"), asset, directory, controller.signal, () => {}, () => {}));
    assert.equal(readdirSync(directory).length, 1);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test("release notes follow the recorded installed version and acknowledgement", () => {
  let recorded = "0.1.1-rc.4.13";
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, "0.1.1-rc.4.14", () => "# [v0.1.1-rc.4.14] Fixture");
  assert.equal(notes.startup(true).version, "0.1.1-rc.4.14");
  notes.markSeen();
  assert.equal(notes.startup(true), null);
  recorded = "0.1.1-rc.4.13";
  assert.equal(notes.startup(false), null);
  assert.equal(recorded, "0.1.1-rc.4.14");
});

test(messages.logText("test.settings.update-notes-document"), () => {
  const { releaseNotesDocument } = load(join(root, "src/config/settings/updates/release.js"));
  const title = "[v0.1.1-rc.5.1] Fixture";
  const body = "\r\n## Changes\r\n\r\n- First change\r\n";
  assert.deepEqual(releaseNotesDocument(`# ${title}\r\n${body}`), { title, body });
  assert.deepEqual(releaseNotesDocument(`# ${title}`), { title, body: "" });
  let recorded = "0.1.1-rc.5";
  const notes = createReleaseNotes({
    read: () => recorded,
    write: (_, version) => {
      recorded = version;
    }
  }, "0.1.1-rc.5.1", () => `# ${title}\r\n${body}`);
  assert.deepEqual(notes.startup(true), notes.current());
  assert.deepEqual(releaseNotesDocument(notes.current().body), { title, body });
  notes.markSeen();
  assert.equal(recorded, "0.1.1-rc.5.1");
  assert.equal(notes.startup(true), null);
  const installed = readFileSync(requirePath("docs/releases/v0.1.1-rc.5.md"), "utf8");
  const document = releaseNotesDocument(installed);
  assert.equal(document.title, "[v0.1.1-rc.5] Authenticated Distribution Succession and Pre-Installation Data Conservation");
  assert.ok(document.body.includes("## Release Discovery and Temporal Governance"));
  assert.ok(document.body.includes("- Established anonymous interrogation"));
});

test(messages.logText("test.settings.update-notes-rendering"), async () => {
  const source = readFileSync(requirePath("src/ui/components/overlays/release-notes.tsx"), "utf8");
  const jsxCompilerOptions = { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX };
  const { outputText } = ts.transpileModule(source, { compilerOptions: jsxCompilerOptions });
  const imports = { "../../../config/settings/updates/release": load(join(root, "src/config/settings/updates/release.js")), micromark: await import("micromark") };
  const moduleExports = { ReleaseNotesDialog: undefined };
  compileFunction(outputText, ["exports", "require"])(moduleExports, (name) => Object.hasOwn(imports, name) ? imports[name] : load(name));
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const version = "0.1.1-rc.5.1";
  const title = `[v${version}] Fixture`;
  const body = [`# ${title}`, "", "## Changes", "", "- **Bold** and `code`", "- *Emphasis*", "", "1. Numbered", "", "<script>alert(1)</script>", "", "[Unsafe](javascript:alert(1))"].join("\n");
  const props = {
    notes: { version, body },
    text: ({ id }) => id,
    acknowledge: () => {}
  };
  const html = renderToStaticMarkup(createElement(moduleExports.ReleaseNotesDialog, props));
  assert.match(html, /<dialog[^>]*aria-labelledby="[^"]+"/u);
  assert.match(html, /<h1[^>]*>\[v0\.1\.1-rc\.5\.1\] Fixture<\/h1>/u);
  assert.equal(html.split(title).length, 2);
  assert.doesNotMatch(html, /ui\.updates\.notes\.current/u);
  assert.match(html, /<h2>Changes<\/h2>/u);
  assert.match(html, /<ul>\s*<li><strong>Bold<\/strong> and <code>code<\/code><\/li>\s*<li><em>Emphasis<\/em><\/li>\s*<\/ul>/u);
  assert.match(html, /<ol>\s*<li>Numbered<\/li>\s*<\/ol>/u);
  assert.match(html, /&lt;script&gt;/u);
  assert.doesNotMatch(html, /<script|href="javascript:/iu);
  assert.match(html, /<\/article><div class="release-notes-actions"><button[^>]*>ui\.updates\.notes\.close<\/button>/u);
});

const { restoreBackup } = load(join(root, "src/storage/entry.js"));
const { STORAGE_PATHS, SETTING_KEYS } = load(join(root, "src/config/storage/paths.js"));
const { UPDATE_PREFERENCES, DEFAULT_UPDATE_PREFERENCES } = load(join(root, "src/config/settings/updates/preferences.js"));
const { createUpdateInstaller } = load(join(root, "src/app/startup/updates/installer.js"));
const { createUpdateService } = load(join(root, "src/app/startup/updates/service.js"));
const { verifyReleaseSignature } = load(join(root, "src/app/startup/updates/authenticity.js"));
const { RELEASE_SOURCE, RELEASE_API } = load(join(root, "src/config/settings/updates/release.js"));

test(messages.logText("test.settings.update-backup"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-backup-"));
  const source = join(directory, "source");
  mkdirSync(source);
  const storage = openStorage(source);
  try {
    const record = storage.files.commit({ kind: "fixture", origin: "fixture", data: Buffer.from("backup content") });
    storage.settings.writeWithFiles("backup-fixture", { saved: 17 }, new Map([
      ["fixture", record.id]
    ]));
    const snapshot = storage.backup();
    storage.settings.write("backup-fixture", { saved: 23 });
    const restored = restoreBackup(snapshot, directory);
    const recovered = openStorage(restored);
    try {
      assert.deepEqual(recovered.settings.read("backup-fixture"), { saved: 17 });
      assert.equal(recovered.settings.references("backup-fixture").get("fixture"), record.id);
      assert.equal(recovered.files.read(record.id).toString(), "backup content");
      assert.equal(recovered.fileRoot(), join(restored, STORAGE_PATHS.files));
      assert.deepEqual(storage.settings.read("backup-fixture"), { saved: 23 });
    } finally {
      recovered.close();
    }
    writeFileSync(join(snapshot, STORAGE_PATHS.files, record.relative_path), "tampered");
    assert.throws(() => restoreBackup(snapshot, directory));
    assert.deepEqual(storage.settings.read("backup-fixture"), { saved: 23 });
    writeFileSync(join(storage.fileRoot(), record.relative_path), "tampered");
    assert.throws(() => storage.backup());
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-preferences-migration"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-preferences-"));
  const storage = openStorage(directory);
  try {
    const { backupBeforeUpdate, applyTiming, automaticInstall, ...fields } = DEFAULT_UPDATE_PREFERENCES;
    const previous = { ...fields, automaticDownload: automaticInstall };
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: 1,
      revision: 7,
      value: { ...previous, channel: "rc", automaticCheck: true }
    });
    const migrated = storage.settings.readVersioned(UPDATE_PREFERENCES);
    assert.equal(migrated.revision, 7);
    assert.equal(migrated.value.automaticCheck, true);
    assert.equal(migrated.version, 5);
    assert.equal(migrated.value.channel, "all");
    assert.equal(migrated.value.backupBeforeUpdate, backupBeforeUpdate);
    assert.equal(migrated.value.applyTiming, "manual");
    storage.settings.writeVersioned(UPDATE_PREFERENCES, migrated.revision, { ...migrated.value, backupBeforeUpdate: false, applyTiming: "restart" });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, "restart");
    storage.settings.write(SETTING_KEYS.updatePreferences, {
      version: 2,
      revision: 9,
      value: { ...previous, channel: "stable", backupBeforeUpdate: false }
    });
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.backupBeforeUpdate, false);
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.applyTiming, "manual");
    assert.equal(storage.settings.readVersioned(UPDATE_PREFERENCES).value.channel, "stable");
    const legacy = { ...previous, backupBeforeUpdate, applyTiming, channel: "rc", deferredVersion: "0.1.1-rc.5.2", interval: "weekly", automaticCheck: true };
    storage.settings.write(SETTING_KEYS.updatePreferences, { version: 3, revision: 11, value: legacy });
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), {
      version: 5,
      revision: 11,
      value: { ...fields, backupBeforeUpdate, applyTiming, automaticInstall, channel: "all", deferredVersion: legacy.deferredVersion, interval: legacy.interval, automaticCheck: true }
    });
    const updated = storage.settings.writeVersioned(UPDATE_PREFERENCES, 11, { ...storage.settings.readVersioned(UPDATE_PREFERENCES).value, channel: "rc" });
    assert.equal(updated.value.channel, "rc");
    assert.deepEqual(storage.settings.readVersioned(UPDATE_PREFERENCES), updated);
  } finally {
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

function signedUpdateFixture(platform = "win32", extension = platform === "win32" ? "exe" : platform === "darwin" ? "dmg" : "AppImage") {
  const version = "0.1.1-rc.5";
  const name = artifactNames(platform, "x64", version).find((entry) => entry.endsWith(`.${extension}`));
  assert.ok(name);
  const asset = { name, size: 3, digest: fixtureDigest, url: `${RELEASE_WEB}/download/v${version}/${name}` };
  const { privateKey, publicKey } = generateKeyPairSync("ed25519");
  const payload = JSON.stringify({ version, name, size: asset.size, sha256: asset.digest });
  const proof = JSON.stringify({ payload, signature: sign(null, Buffer.from(payload), privateKey).toString("base64") });
  const signature = { name: `${name}${RELEASE_SOURCE.signatureSuffix}`, size: Buffer.byteLength(proof), digest: createHash("sha256").update(proof).digest("hex"), url: `${asset.url}${RELEASE_SOURCE.signatureSuffix}` };
  const release = { tag_name: `v${version}`, draft: false, prerelease: true, assets: [asset, signature].map((file) => ({ name: file.name, state: "uploaded", size: file.size, digest: `sha256:${file.digest}`, browser_download_url: file.url })) };
  return { version, asset, proof, signature, release, publicKey: publicKey.export({ type: "spki", format: "pem" }).toString() };
}

test(messages.logText("test.settings.update-authentication"), () => {
  const fixture = signedUpdateFixture();
  verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, fixture.publicKey);
  assert.throws(() => verifyReleaseSignature("0.1.1-rc.6", fixture.asset, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, { ...fixture.asset, digest: "0".repeat(64) }, fixture.proof, fixture.publicKey));
  assert.throws(() => verifyReleaseSignature(fixture.version, fixture.asset, fixture.proof, signedUpdateFixture().publicKey));
  const candidate = selectRelease([fixture.release], "0.1.1-rc.4.13", "rc", "win32", "x64");
  assert.deepEqual(candidate.assets[0].signature, fixture.signature);
});

test(messages.logText("test.settings.update-controls"), () => {
  const calls = [];
  const jsx = (type, props) => typeof type === "function" ? type(props) : { type, props };
  const runtime = { jsx, jsxs: jsx, Fragment: Symbol() };
  const preferences = load(join(root, "src/config/settings/updates/preferences.js"));
  const release = load(join(root, "src/config/settings/updates/release.js"));
  const { INITIAL_UPDATE_SNAPSHOT } = load(join(root, "src/config/settings/updates/state.js"));
  const controls = { UpdateSelect: undefined, UpdateSwitch: undefined, UpdateSettingLabel: undefined };
  const moduleExports = { UpdateSettings: undefined };

  function compile(path, output, imports) {
    const { outputText } = ts.transpileModule(readFileSync(requirePath(path), "utf8"), {
      compilerOptions: { ...compilerOptions, jsx: ts.JsxEmit.ReactJSX }
    });
    compileFunction(outputText, ["exports", "require"])(output, (name) => name === "react/jsx-runtime" ? runtime : imports[name]);
  }

  function nodes(node) {
    if (Array.isArray(node)) return node.flatMap(nodes);
    if (!node || typeof node !== "object") return [];
    return [node, ...nodes(node.props?.children)];
  }

  compile("src/ui/pages/settings/updates/controls.tsx", controls, {
    "../../../../config/settings/updates/preferences": preferences,
    "../../../components/settings/setting-timing": {
      SettingTiming: () => null
    }
  });
  compile("src/ui/pages/settings/updates/updates.tsx", moduleExports, {
    "../../../../config/settings/updates/preferences": preferences,
    "../../../../config/settings/updates/release": release,
    "../../../client/state/transport": {
      desktop: {
        setUpdatePreferences: async (value) => calls.push(value)
      },
      reportClientFailure: () => undefined
    },
    "../../../components/settings/settings-section": {
      SettingsSection: ({ children }) => children
    },
    "../../../components/overlays/contextual-help": {
      ContextualHelp: () => null
    },
    "./controls": controls
  });

  function render(automaticCheck, candidate, deferredVersion = null, busy = false) {
    const value = { ...DEFAULT_UPDATE_PREFERENCES, automaticCheck, deferredVersion, interval: "weekly" };
    const updates = {
      ...INITIAL_UPDATE_SNAPSHOT,
      supported: true,
      candidate,
      preferences: { version: UPDATE_PREFERENCES.version, revision: 5, value }
    };
    return nodes(moduleExports.UpdateSettings({
      updates,
      busy,
      text: ({ id, params }) => params?.version ? `${id}:${params.version}` : id
    }));
  }

  const candidate = selectRelease([updateRelease("0.1.1-rc.5.3")], "0.1.1-rc.5.2", "all", "win32", "x64");
  const interval = (tree) => tree.find((node) => node.props.id === "update-interval").props;
  const action = (tree, text) => tree.find((node) => node.type === "button" && node.props.children === text)?.props;
  const off = render(false, null);
  assert.equal(interval(off).disabled, true);
  assert.equal(interval(off).value, "weekly");
  assert.equal(action(off, "ui.updates.check.now").disabled, false);
  assert.equal(action(off, "ui.updates.defer.unavailable").disabled, true);
  const on = render(true, candidate);
  assert.equal(interval(on).disabled, false);
  assert.equal(interval(on).value, "weekly");
  assert.equal(interval(render(true, candidate, null, true)).disabled, true);
  const channel = on.find((node) => node.props.id === "update-channel");
  assert.deepEqual(channel.props.children.map((entry) => entry.props.value), ["stable", "rc", "all"]);
  const current = action(on, "ui.updates.defer.action:0.1.1-rc.5.3");
  assert.equal(current.disabled, false);
  current.onClick();
  assert.equal(calls.at(-1).expectedRevision, 5);
  assert.equal(calls.at(-1).value.deferredVersion, "0.1.1-rc.5.3");
  const deferred = render(false, candidate, "0.1.1-rc.5.2");
  assert.equal(action(deferred, "ui.updates.defer.action:0.1.1-rc.5.3").disabled, false);
  action(deferred, "ui.updates.defer.clear:0.1.1-rc.5.2").onClick();
  assert.equal(calls.at(-1).value.deferredVersion, null);
  assert.equal(action(render(false, null, "0.1.1-rc.5.2"), "ui.updates.defer.clear:0.1.1-rc.5.2").disabled, false);
  assert.equal(action(render(false, candidate, "0.1.1-rc.5.3"), "ui.updates.defer.action:0.1.1-rc.5.3"), undefined);
});

test(messages.logText("test.settings.update-deferral"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-deferral-"));
  const storage = openStorage(directory);
  const logs = [];
  let releases = [updateRelease("0.1.1-rc.5.2")];
  const dependencies = {
    current: "0.1.1-rc.5.1",
    platform: "win32",
    arch: "x64",
    supported: true,
    settings: storage.settings,
    notes: createReleaseNotes(storage.settings, "0.1.1-rc.5.1", () => "# [v0.1.1-rc.5.1] Fixture"),
    request: async (url) => String(url).startsWith(RELEASE_API) ? Response.json(releases) : new Response("abc"),
    installer: createUpdateInstaller({
      platform: "win32",
      arch: "x64",
      current: "0.1.1-rc.5.1",
      executable: join(directory, "Ousia.exe"),
      root: join(directory, "staged"),
      publicKey: signedUpdateFixture().publicKey,
      relaunch: () => undefined
    }),
    openRelease: async () => undefined,
    downloadRoot: () => directory,
    backup: () => directory,
    revealDownload: () => undefined,
    changed: () => undefined,
    log: (message) => logs.push(message.id)
  };
  let service = createUpdateService(dependencies);
  const defer = (version) => {
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, deferredVersion: version }
    });
  };
  const notices = () => logs.filter((id) => id === "log.updates.available").length;
  try {
    service.start();
    assert.equal(service.snapshot().candidate, null);
    assert.throws(() => defer("0.1.1-rc.5.2"));
    await service.check(false);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.2");
    assert.equal(notices(), 1);
    await service.check(false);
    assert.equal(notices(), 1);
    defer("0.1.1-rc.5.2");
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1-rc.5.2");
    await service.check(false);
    assert.equal(notices(), 1);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.2");
    await service.check();
    assert.equal(notices(), 2);
    releases = [updateRelease("0.1.1-rc.5.3"), ...releases];
    await service.check(false);
    assert.equal(notices(), 3);
    assert.equal(service.snapshot().candidate.version, "0.1.1-rc.5.3");
    defer("0.1.1-rc.5.3");
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1-rc.5.3");
    await service.check(false);
    assert.equal(notices(), 3);
    defer(null);
    await service.check(false);
    assert.equal(notices(), 4);
    assert.equal(service.snapshot().preferences.value.deferredVersion, null);
    const current = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: current.revision,
      value: { ...current.value, channel: "stable" }
    });
    await service.check();
    assert.equal(service.snapshot().candidate, null);
    assert.equal(service.snapshot().status, "upToDate");
    releases = [updateRelease("0.1.1"), ...releases];
    await service.check();
    assert.equal(service.snapshot().candidate.version, "0.1.1");
    defer("0.1.1");
    assert.equal(service.snapshot().preferences.value.deferredVersion, "0.1.1");
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-application"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-application-"));
  const storage = openStorage(directory);
  const fixture = signedUpdateFixture();
  const msi = signedUpdateFixture("win32", "msi");
  fixture.release.assets.push(msi.release.assets[0]);
  const executable = join(directory, "Ousia.exe");
  writeFileSync(executable, "old");
  writeFileSync(join(directory, "Uninstall Ousia.exe"), "uninstaller");
  const calls = [];
  const logs = [];
  let failBackup = false;
  let transfers = 0;
  const installer = createUpdateInstaller({
    platform: "win32",
    arch: "x64",
    current: "0.1.1-rc.4.13",
    executable,
    root: join(directory, "staged"),
    publicKey: fixture.publicKey,
    relaunch: (path, args) => {
      assert.equal(readFileSync(path, "utf8"), "abc");
      calls.push(args);
    }
  });
  const dependencies = {
    current: "0.1.1-rc.4.13",
    platform: "win32",
    arch: "x64",
    supported: true,
    settings: storage.settings,
    installer,
    notes: createReleaseNotes(storage.settings, "0.1.1-rc.4.13", () => "# [v0.1.1-rc.4.13] Fixture"),
    request: async (url) => {
      if (String(url).startsWith(RELEASE_API)) return Response.json([fixture.release]);
      if (String(url) === fixture.signature.url) return new Response(fixture.proof);
      if (String(url) === fixture.asset.url || String(url) === msi.asset.url) {
        transfers += 1;
        return new Response("abc");
      }
      throw new ApplicationFailure({ id: "error.updates.unavailable" });
    },
    openRelease: async () => undefined,
    downloadRoot: () => join(directory, "downloads"),
    backup: () => {
      calls.push("backup");
      if (failBackup) throw new ApplicationFailure({ id: "error.storage.backup" });
      return storage.backup();
    },
    revealDownload: (path) => {
      assert.ok(readdirSync(path).includes(fixture.asset.name));
      assert.ok(readdirSync(path).includes(msi.asset.name));
      calls.push("reveal");
    },
    changed: () => undefined,
    log: (message) => logs.push(message.id)
  };
  let service = createUpdateService(dependencies);
  try {
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.capability, "restart");
    assert.equal(service.snapshot().application.phase, "idle");
    await service.revealDownload();
    assert.deepEqual(calls, ["reveal"]);
    calls.length = 0;
    const automatic = service.snapshot().preferences;
    service.setPreferences({
      expectedRevision: automatic.revision,
      value: { ...automatic.value, automaticInstall: true, applyTiming: "restart" }
    });
    await service.check();
    assert.equal(service.snapshot().application.phase, "reserved");
    assert.ok(!logs.includes("log.updates.apply.reserved"));
    assert.deepEqual(calls, []);
    assert.equal(service.cancelApplication(), true);
    assert.equal(service.snapshot().application.phase, "idle");
    assert.equal(storage.settings.read(SETTING_KEYS.updateReservation), null);
    await service.check();
    assert.equal(service.snapshot().application.phase, "reserved");
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.snapshot().application.phase, "reserved");
    service.beginShutdown(false);
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, []);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    assert.equal(service.prepareRestart(new ApplicationFailure({ id: "error.runtime.process" })), null);
    assert.deepEqual(calls, []);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    assert.equal(service.beginRestart(), true);
    failBackup = true;
    assert.equal(service.prepareRestart(), null);
    assert.deepEqual(calls, ["backup"]);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    service.beginShutdown(true);
    assert.equal(service.snapshot().application.phase, "applying");
    failBackup = false;
    const reserved = storage.settings.read(SETTING_KEYS.updateReservation);
    const launch = service.prepareRestart(undefined, false);
    assert.equal(typeof launch, "function");
    assert.deepEqual(calls, ["backup", "backup"]);
    launch();
    assert.deepEqual(calls, [
      "backup",
      "backup",
      ["--updated", "/S"]
    ]);
    assert.deepEqual(storage.settings.read(SETTING_KEYS.updateReservation), reserved);
    installer.launch(installer.restore(reserved));
    assert.deepEqual(calls.at(-1), ["--updated", "/S", "--force-run"]);
    service.dispose();
    service = createUpdateService(dependencies);
    service.start();
    await service.check();
    assert.equal(service.snapshot().application.phase, "idle");
    assert.equal(service.snapshot().download.status, "ready");
    assert.equal(transfers, 2);
    service.dispose();
    service = createUpdateService({ ...dependencies, current: fixture.version });
    service.start();
    assert.ok(logs.includes("log.updates.applied"));
  } finally {
    service.dispose();
    storage.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-cache"), async () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-update-cache-"));
  try {
    const storageRoot = join(directory, "cache");
    const legacyRoot = join(directory, "Downloads");
    const fixture = signedUpdateFixture();
    const msi = signedUpdateFixture("win32", "msi");
    const assets = [fixture.asset, msi.asset];
    let transfers = 0;
    const request = async () => {
      transfers += 1;
      return new Response("abc");
    };
    for (let startup = 0; startup < 3; startup += 1) {
      pruneUpdateCache(storageRoot, "0.1.1-rc.4.13");
      const cache = updateCacheDirectory(storageRoot, fixture.version);
      for (const asset of assets) await cachedAsset(request, asset, cache, new AbortController().signal, () => undefined, () => undefined);
      assert.deepEqual(readdirSync(cache).sort(), assets.map((asset) => asset.name).sort());
    }
    assert.equal(transfers, 2);
    const obsolete = join(legacyRoot, "Ousia-update-5zg75O");
    const unrelated = join(legacyRoot, "Ousia-update-abcdef");
    mkdirSync(obsolete, { recursive: true });
    mkdirSync(unrelated, { recursive: true });
    writeFileSync(join(obsolete, msi.asset.name), "abc");
    writeFileSync(join(unrelated, "personal.txt"), "keep");
    removeLegacyDownloads(legacyRoot, "win32", "x64");
    assert.deepEqual(readdirSync(legacyRoot), ["Ousia-update-abcdef"]);
    pruneUpdateCache(storageRoot, fixture.version);
    assert.deepEqual(readdirSync(storageRoot), []);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-appimage"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-appimage-"));
  try {
    const fixture = signedUpdateFixture("linux");
    const appImage = join(directory, "current.AppImage");
    const path = join(directory, fixture.asset.name);
    writeFileSync(appImage, "old", { mode: 0o755 });
    writeFileSync(path, "abc");
    let failLaunch = true;
    let relaunches = 0;
    const installer = createUpdateInstaller({
      platform: "linux",
      arch: "x64",
      current: "0.1.1-rc.4.13",
      executable: appImage,
      appImage,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      relaunch: (file) => {
        assert.equal(file, appImage);
        relaunches += 1;
        if (failLaunch) throw new ApplicationFailure({ id: "error.updates.apply" });
      }
    });
    const reserved = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reserved);
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(appImage, "utf8"), "old");
    failLaunch = false;
    installer.launch(update);
    assert.equal(readFileSync(appImage, "utf8"), "abc");
    assert.equal(relaunches, 2);
    writeFileSync(appImage, "old");
    installer.launch(update, false);
    assert.equal(readFileSync(appImage, "utf8"), "abc");
    assert.equal(relaunches, 2);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, `current.AppImage${RELEASE_SOURCE.appImageRollbackSuffix}`), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-dmg"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-dmg-"));
  try {
    const fixture = signedUpdateFixture("darwin");
    const current = "0.1.1-rc.4.13";
    const bundle = join(directory, "Renamed Ousia.app");
    const executable = join(bundle, "Contents", "MacOS", "Ousia");
    const path = join(directory, fixture.asset.name);
    const calls = [];
    let rejectSignature = false;
    let rejectRelaunch = false;
    let imageVersion = fixture.version;

    function createBundle(destination, version, bytes) {
      mkdirSync(join(destination, "Contents", "MacOS"), { recursive: true });
      writeFileSync(join(destination, "Contents", "Info.plist"), JSON.stringify({ CFBundleIdentifier: "io.ousia.desktop", CFBundleExecutable: "Ousia", CFBundleShortVersionString: version }));
      writeFileSync(join(destination, "Contents", "MacOS", "Ousia"), bytes, { mode: 0o755 });
    }

    createBundle(bundle, current, "old");
    writeFileSync(path, "abc");
    const installer = createUpdateInstaller({
      platform: "darwin",
      arch: "x64",
      current,
      executable,
      appImage: undefined,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      runTool: (tool, args) => {
        if (tool === "/usr/bin/plutil") return readFileSync(args[4], "utf8");
        if (tool === "/usr/bin/hdiutil") {
          if (args[0] === "attach") {
            assert.ok(args.includes("-readonly"));
            assert.ok(args.includes("-noautoopen"));
            assert.equal(readFileSync(args.at(-1), "utf8"), "abc");
            createBundle(join(args[args.indexOf("-mountpoint") + 1], "Ousia.app"), imageVersion, "new");
          } else {
            assert.equal(args[0], "detach");
            rmSync(join(args[1], "Ousia.app"), { recursive: true, force: true });
          }
        } else if (tool === "/usr/bin/ditto") cpSync(args[0], args[1], { recursive: true });
        else {
          assert.equal(tool, "/usr/bin/codesign");
          assert.deepEqual(args.slice(0, 3), ["--verify", "--deep", "--strict"]);
          if (rejectSignature) throw new ApplicationFailure({ id: "error.updates.apply" });
        }
        return "";
      },
      relaunch: (file) => {
        calls.push(file);
        if (rejectRelaunch) throw new ApplicationFailure({ id: "error.updates.apply" });
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: null }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    imageVersion = current;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    imageVersion = fixture.version;
    rejectSignature = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    rejectSignature = false;
    rejectRelaunch = true;
    assert.throws(() => installer.launch(update));
    assert.equal(readFileSync(executable, "utf8"), "old");
    rejectRelaunch = false;
    installer.launch(update, false);
    assert.equal(readFileSync(executable, "utf8"), "new");
    assert.deepEqual(calls, [executable]);
    assert.ok(readdirSync(directory).some((entry) => entry.startsWith(RELEASE_SOURCE.reservationPrefix) && readFileSync(join(directory, entry, "Renamed Ousia.app.previous", "Contents", "MacOS", "Ousia"), "utf8") === "old"));
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.update-msi"), () => {
  const directory = mkdtempSync(join(realpathSync(tmpdir()), "ousia-update-msi-"));
  try {
    const fixture = signedUpdateFixture("win32", "msi");
    const path = join(directory, fixture.asset.name);
    writeFileSync(path, "abc");
    const registration = { productCode: "{A1234567-BCDE-F012-3456-789ABCDEF012}", upgradeCode: "{B1234567-BCDE-F012-3456-789ABCDEF012}", context: 2 };
    let registered = registration;
    const executable = "C:\\Program Files\\Ousia\\Ousia.exe";
    const commands = [];
    const installer = createUpdateInstaller({
      platform: "win32",
      arch: "x64",
      current: "0.1.1-rc.4.13",
      executable,
      appImage: undefined,
      root: join(directory, "staged"),
      publicKey: fixture.publicKey,
      systemRoot: "C:\\Windows",
      runTool: (file, args) => {
        assert.equal(file, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
        assert.deepEqual(args.slice(0, 5), ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand"]);
        const source = Buffer.from(args[5], "base64").toString("utf16le");
        assert.ok(source.includes("ProductsEx"));
        assert.ok(source.includes("ComponentPath"));
        return JSON.stringify(registered);
      },
      relaunch: (file, args) => {
        assert.equal(file, "C:\\Windows\\System32\\WindowsPowerShell\\v1.0\\powershell.exe");
        const source = Buffer.from(args[5], "base64").toString("utf16le");
        const encoded = source.match(/FromBase64String\('([^']+)'\)/u)?.[1];
        assert.ok(encoded);
        const data = JSON.parse(Buffer.from(encoded, "base64").toString("utf8"));
        assert.equal(data.executable, executable);
        assert.equal(data.msiexec, "C:\\Windows\\System32\\msiexec.exe");
        assert.equal(data.digest, fixture.asset.digest);
        assert.equal(readFileSync(data.path, "utf8"), "abc");
        assert.equal(data.upgradeCode, registration.upgradeCode);
        assert.ok(source.includes("/quiet /norestart"));
        assert.ok(source.includes("APPLICATIONFOLDER="));
        assert.ok(source.includes("REINSTALLMODE=vamus"));
        assert.ok(source.includes("Wait = $true"));
        assert.ok(source.includes("Get-FileHash -InputStream"));
        commands.push(data);
      }
    });
    assert.equal(installer.canInstall(fixture.asset), true);
    assert.equal(installer.canInstall(signedUpdateFixture().asset), false);
    assert.throws(() => installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: null }));
    const reservation = installer.reserve({ version: fixture.version, asset: fixture.asset, path, signature: fixture.proof });
    const update = installer.restore(reservation);
    registered = { ...registration, upgradeCode: "{C1234567-BCDE-F012-3456-789ABCDEF012}" };
    assert.throws(() => installer.launch(update));
    assert.deepEqual(commands, []);
    registered = registration;
    installer.launch(update, false);
    installer.launch(update);
    assert.deepEqual(commands.map((entry) => entry.restart), [false, true]);
    assert.deepEqual(commands.map((entry) => entry.context), [2, 2]);
    writeFileSync(update.path, "tampered");
    assert.throws(() => installer.launch(update));
    assert.equal(commands.length, 2);
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
