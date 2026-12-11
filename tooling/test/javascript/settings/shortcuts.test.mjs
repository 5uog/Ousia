/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../messages/src/catalog.cjs";
import { errorId, installShortcutDom, keyEvent, loadShortcutFixture, shortcutDatabase, shortcutModules } from "../fixtures/settings/shortcuts.fixture.mjs";

const { canonicalShortcut, reservedShortcuts, shortcutFromEvent } = loadShortcutFixture(shortcutModules.keys);
const { DEFAULT_SHORTCUTS, SHORTCUTS, isShortcuts } = loadShortcutFixture(shortcutModules.settings);
const { GLOBAL_SHORTCUT } = loadShortcutFixture(shortcutModules.globalSettings);
const { createShortcuts } = loadShortcutFixture(shortcutModules.service);
const { createSettings } = loadShortcutFixture(shortcutModules.storage);
const { openDatabase } = loadShortcutFixture(shortcutModules.database);
const { translate } = loadShortcutFixture(shortcutModules.catalog);
const { isRequest } = loadShortcutFixture(shortcutModules.validation);
const { CONTRACT_VERSION } = loadShortcutFixture(shortcutModules.ipc);
const { INITIAL_SETTING_REVISION } = loadShortcutFixture(shortcutModules.definition);
const { DESKTOP_PLATFORMS } = loadShortcutFixture(shortcutModules.platform);
const { LANGUAGES } = loadShortcutFixture(shortcutModules.appearance);
const { dispatchShortcut } = loadShortcutFixture(shortcutModules.dispatch);
const { UI_TARGETS } = loadShortcutFixture(shortcutModules.navigation);

test(messages.logText("test.settings.shortcuts.keys"), () => {
  assert.equal(canonicalShortcut("shift+ctrl+a"), "Control+Shift+A");
  assert.equal(canonicalShortcut("ctrl+control+a"), null);
  assert.equal(canonicalShortcut("a"), "A");
  assert.equal(canonicalShortcut("F24"), "F24");
  assert.equal(canonicalShortcut("F25"), null);
  assert.equal(canonicalShortcut("Ctrl++"), "Control+Plus");
  assert.equal(canonicalShortcut("Ctrl+Alt+"), null);
  assert.equal(canonicalShortcut("cmd+q"), "Super+Q");

  const japanese = keyEvent("@", { ctrlKey: true });
  const english = keyEvent("@", { ctrlKey: true, shiftKey: true });
  assert.equal(shortcutFromEvent(japanese), "Control+@");
  assert.equal(shortcutFromEvent(english), "Control+Shift+@");
  assert.equal(shortcutFromEvent(keyEvent(" ", { ctrlKey: true })), "Control+Space");
  assert.equal(shortcutFromEvent(keyEvent("+", { ctrlKey: true })), "Control+Plus");
  assert.equal(shortcutFromEvent({ ...japanese, isComposing: true }), null);
  assert.equal(shortcutFromEvent({
    ...japanese,
    getModifierState: () => true
  }), null);
  assert.equal(shortcutFromEvent(keyEvent("Dead")), null);

  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.mac).includes("Super+Q"), true);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.windows).includes("Super+Q"), false);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.linux).includes("Tab"), true);
  for (const platform of Object.values(DESKTOP_PLATFORMS)) assert.ok(reservedShortcuts(platform).includes("Control+F"));
});

test(messages.logText("test.settings.shortcuts.validation"), () => {
  const binding = "Control+F8";
  assert.equal(isShortcuts(DEFAULT_SHORTCUTS), true);
  assert.deepEqual(SHORTCUTS.migrate(1, { ...DEFAULT_SHORTCUTS, jobs: "Control+F", logs: binding }), {
    ok: true,
    value: { ...DEFAULT_SHORTCUTS, logs: binding }
  });
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(1, "Control+F"), { ok: true, value: null });
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(1, binding), { ok: true, value: binding });
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: binding, logs: binding }), false);
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: "ctrl+f8" }), false);
  assert.equal(isRequest("shortcutChange", {
    version: CONTRACT_VERSION,
    input: { action: "unknown", expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), false);
  assert.equal(isRequest("shortcutChange", {
    version: CONTRACT_VERSION,
    input: { action: "jobs", expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), true);
  assert.equal(isRequest("shortcutChange", {
    version: CONTRACT_VERSION,
    input: { action: "jobs", expectedRevision: INITIAL_SETTING_REVISION, value: binding, extra: true }
  }), false);
});

test(messages.logText("test.settings.shortcuts"), () => {
  const binding = "Control+F8";
  const database = openDatabase(shortcutDatabase);
  const service = createShortcuts(createSettings(database), DESKTOP_PLATFORMS.mac);
  let revision = INITIAL_SETTING_REVISION;

  try {
    assert.deepEqual(service.snapshot().record.value, DEFAULT_SHORTCUTS);
    assert.throws(() => service.change({ action: "jobs", expectedRevision: revision, value: "Super+Q" }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: "jobs", expectedRevision: revision, value: "Tab" }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: "jobs", expectedRevision: revision, value: "Control+F" }), errorId("error.shortcuts.conflict"));

    const saved = service.change({ action: "jobs", expectedRevision: revision, value: binding });
    assert.equal(saved.id, "log.shortcuts.saved");
    for (const language of LANGUAGES) {
      const rendered = translate(language, saved);
      assert.equal(rendered.includes(binding), true);
      assert.doesNotMatch(rendered, /[{}]/u);
    }

    revision = service.snapshot().record.revision;
    assert.equal(service.observe(INITIAL_SETTING_REVISION), false);
    assert.equal(service.observe(revision), true);
    assert.equal(service.observe(revision), false);
    assert.equal(service.clearObservation(), true);
    assert.equal(service.change({ action: "jobs", expectedRevision: revision, value: binding }), null);
    assert.throws(() => service.change({ action: "logs", expectedRevision: revision, value: binding }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: "jobs", expectedRevision: INITIAL_SETTING_REVISION, value: null }), errorId("error.settings.conflict"));
  } finally {
    database.close();
  }

  assert.throws(() => service.change({ action: "jobs", expectedRevision: revision, value: null }), errorId("error.storage.settings"));
  assert.equal(service.snapshot().record.value.jobs, binding);

  const reopened = openDatabase(shortcutDatabase);
  try {
    const restored = createShortcuts(createSettings(reopened));
    assert.equal(restored.snapshot().record.value.jobs, binding);
    assert.equal(restored.snapshot().effectiveRevision, null);
    assert.equal(restored.change({ action: "jobs", expectedRevision: revision, value: null }).id, "log.shortcuts.cleared");
    assert.deepEqual(restored.snapshot().record.value, DEFAULT_SHORTCUTS);
  } finally {
    reopened.close();
  }
});

test(messages.logText("test.settings.shortcuts.dispatch"), (context) => {
  const { state, targets, Element, Input, Button } = installShortcutDom(context);
  const assignments = { ...DEFAULT_SHORTCUTS, jobs: "Control+F8", search: "Control+F9", calculate: "Control+F10" };
  const reserved = reservedShortcuts(DESKTOP_PLATFORMS.windows);
  const navigation = [];
  const navigate = (page) => navigation.push(page);
  const dispatch = (event) => dispatchShortcut(event, assignments, reserved, navigate);
  const input = new Input();
  input.editable = true;
  const editor = new Element();
  editor.isContentEditable = true;

  for (const overrides of [
    { target: input },
    { target: editor },
    { repeat: true },
    { isComposing: true },
    { defaultPrevented: true },
    {
      getModifierState: () => true
    }
  ]) dispatch(keyEvent("F8", { ctrlKey: true, ...overrides }));
  state.modal = true;
  dispatch(keyEvent("F8", { ctrlKey: true }));
  assert.deepEqual(navigation, []);

  state.modal = false;
  const navigateEvent = keyEvent("F8", { ctrlKey: true });
  dispatch(navigateEvent);
  assert.deepEqual(navigation, ["jobs"]);
  assert.equal(navigateEvent.defaultPrevented, true);

  const absent = keyEvent("F9", { ctrlKey: true });
  dispatch(absent);
  assert.equal(absent.defaultPrevented, false);
  targets.set(UI_TARGETS.globalSearch, input);
  dispatch(keyEvent("F9", { ctrlKey: true }));
  assert.equal(state.activeElement, input);

  const submit = new Button();
  targets.set(UI_TARGETS.projectionSubmit, submit);
  submit.disabled = true;
  dispatch(keyEvent("F10", { ctrlKey: true }));
  submit.disabled = false;
  submit.inert = true;
  dispatch(keyEvent("F10", { ctrlKey: true }));
  assert.equal(state.submissions, 0);

  submit.inert = false;
  const submitEvent = keyEvent("F10", { ctrlKey: true });
  dispatch(submitEvent);
  assert.equal(state.submissions, 1);
  assert.equal(submitEvent.defaultPrevented, true);
});
