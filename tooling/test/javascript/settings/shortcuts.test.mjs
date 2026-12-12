/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../messages/src/catalog.cjs";
import { errorId, loadShortcutFixture, shortcutDatabase, shortcutModules } from "../fixtures/settings/shortcuts.fixture.mjs";
import { shortcutsCases as testData } from "../fixtures/settings/shortcuts.fixture.mjs";
import { installShortcutDom, keyEvent } from "../mocks/shortcut-dom.mock.mjs";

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
const { SHORTCUT_INTERACTION } = loadShortcutFixture(shortcutModules.interaction);

test(messages.logText("test.settings.shortcuts.keys"), () => {
  const samples = testData.shortcutsKeys;
  assert.equal(canonicalShortcut(samples.canonicalShortcut), samples.expectedCanonicalShortcut);
  assert.equal(canonicalShortcut(samples.canonicalShortcut2), null);
  assert.equal(canonicalShortcut(samples.canonicalShortcutA), samples.expectedCanonicalShortcutA);
  assert.equal(canonicalShortcut(samples.canonicalShortcutF24), samples.expectedCanonicalShortcutF24);
  assert.equal(canonicalShortcut(samples.canonicalShortcutF25), null);
  assert.equal(canonicalShortcut(samples.canonicalShortcut3), samples.expectedCanonicalShortcut2);
  assert.equal(canonicalShortcut(samples.canonicalShortcut4), null);
  assert.equal(canonicalShortcut(samples.canonicalShortcut5), samples.expectedCanonicalShortcut3);

  const japanese = keyEvent(samples.keyEvent, samples.keyEventSecond());
  const english = keyEvent(samples.keyEvent, samples.keyEventSecondCtrlKeyShiftKey());
  assert.equal(shortcutFromEvent(japanese), samples.expectedShortcutFromEvent);
  assert.equal(shortcutFromEvent(english), samples.expectedShortcutFromEvent2);
  assert.equal(shortcutFromEvent(keyEvent(samples.keyEventSample, samples.keyEventSecond())), samples.expectedShortcutFromEvent3);
  assert.equal(shortcutFromEvent(keyEvent(samples.keyEvent2, samples.keyEventSecond())), samples.expectedShortcutFromEvent4);
  assert.equal(shortcutFromEvent({ ...japanese, isComposing: samples.isComposing }), null);
  assert.equal(shortcutFromEvent({
    ...japanese,
    getModifierState: () => true
  }), null);
  assert.equal(shortcutFromEvent(keyEvent(samples.keyEventDead)), null);

  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.mac).includes(samples.includes), true);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.windows).includes(samples.includes), false);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.linux).includes(samples.includesTab), true);
  for (const platform of Object.values(DESKTOP_PLATFORMS)) assert.ok(reservedShortcuts(platform).includes(samples.includes2));
});

test(messages.logText("test.settings.shortcuts.validation"), () => {
  const samples = testData.shortcutsValidation;
  const binding = samples.binding;
  assert.equal(isShortcuts(DEFAULT_SHORTCUTS), true);
  assert.deepEqual(SHORTCUTS.migrate(samples.migrate, { ...DEFAULT_SHORTCUTS, jobs: samples.jobs, logs: binding }), {
    ok: samples.ok,
    value: { ...DEFAULT_SHORTCUTS, logs: binding }
  });
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(samples.migrate, samples.migrateSecond), samples.expectedMigrate());
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(samples.migrate, binding), { ok: samples.ok, value: binding });
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: binding, logs: binding }), false);
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: samples.jobs2 }), false);
  assert.equal(isRequest(samples.isRequest, {
    version: CONTRACT_VERSION,
    input: { action: samples.action, expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), false);
  assert.equal(isRequest(samples.isRequest, {
    version: CONTRACT_VERSION,
    input: { action: samples.actionJobs, expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), true);
  assert.equal(isRequest(samples.isRequest, {
    version: CONTRACT_VERSION,
    input: { action: samples.actionJobs, expectedRevision: INITIAL_SETTING_REVISION, value: binding, extra: samples.extra }
  }), false);
});

test(messages.logText("test.settings.shortcuts"), () => {
  const samples = testData.settingsShortcuts;
  const binding = samples.binding;
  const database = openDatabase(shortcutDatabase);
  const service = createShortcuts(createSettings(database), DESKTOP_PLATFORMS.mac);
  let revision = INITIAL_SETTING_REVISION;

  try {
    assert.deepEqual(service.snapshot().record.value, DEFAULT_SHORTCUTS);
    assert.throws(() => service.change({ action: samples.action, expectedRevision: revision, value: samples.value }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: samples.action, expectedRevision: revision, value: samples.valueTab }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: samples.action, expectedRevision: revision, value: samples.value2 }), errorId("error.shortcuts.conflict"));

    const saved = service.change({ action: samples.action, expectedRevision: revision, value: binding });
    assert.equal(saved.id, samples.expectedId);
    for (const language of LANGUAGES) {
      const rendered = translate(language, saved);
      assert.equal(rendered.includes(binding), true);
      assert.doesNotMatch(rendered, samples.expectedRendered());
    }

    revision = service.snapshot().record.revision;
    assert.equal(service.observe(INITIAL_SETTING_REVISION), false);
    assert.equal(service.observe(revision), true);
    assert.equal(service.observe(revision), false);
    assert.equal(service.clearObservation(), true);
    assert.equal(service.change({ action: samples.action, expectedRevision: revision, value: binding }), null);
    assert.throws(() => service.change({ action: samples.actionLogs, expectedRevision: revision, value: binding }), errorId("error.shortcuts.conflict"));
    assert.throws(() => service.change({ action: samples.action, expectedRevision: INITIAL_SETTING_REVISION, value: samples.valueNull }), errorId("error.settings.conflict"));
  } finally {
    database.close();
  }

  assert.throws(() => service.change({ action: samples.action, expectedRevision: revision, value: samples.valueNull }), errorId("error.storage.settings"));
  assert.equal(service.snapshot().record.value.jobs, binding);

  const reopened = openDatabase(shortcutDatabase);
  try {
    const restored = createShortcuts(createSettings(reopened));
    assert.equal(restored.snapshot().record.value.jobs, binding);
    assert.equal(restored.snapshot().effectiveRevision, null);
    assert.equal(restored.change({ action: samples.action, expectedRevision: revision, value: samples.valueNull }).id, samples.expectedIdLogShortcutsCleared);
    assert.deepEqual(restored.snapshot().record.value, DEFAULT_SHORTCUTS);
  } finally {
    reopened.close();
  }
});

test(messages.logText("test.settings.shortcuts.dispatch"), (context) => {
  const samples = testData.shortcutsDispatch;
  const { state, targets, Element, Input, Button } = installShortcutDom(context, SHORTCUT_INTERACTION);
  const assignments = { ...DEFAULT_SHORTCUTS, jobs: samples.jobs, search: samples.search, calculate: samples.calculate };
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
    samples.testSecond(),
    samples.testSecondIsComposing(),
    samples.testSecondDefaultPrevented(),
    {
      getModifierState: () => true
    }
  ]) dispatch(keyEvent(samples.keyEvent, { ctrlKey: samples.ctrlKey, ...overrides }));
  state.modal = true;
  dispatch(keyEvent(samples.keyEvent, samples.keyEventSecond()));
  assert.deepEqual(navigation, samples.expectedNavigation());

  state.modal = false;
  const navigateEvent = keyEvent(samples.keyEvent, samples.keyEventSecond());
  dispatch(navigateEvent);
  assert.deepEqual(navigation, samples.expectedNavigation2());
  assert.equal(navigateEvent.defaultPrevented, true);

  const absent = keyEvent(samples.keyEventF9, samples.keyEventSecond());
  dispatch(absent);
  assert.equal(absent.defaultPrevented, false);
  targets.set(UI_TARGETS.globalSearch, input);
  dispatch(keyEvent(samples.keyEventF9, samples.keyEventSecond()));
  assert.equal(state.activeElement, input);

  const submit = new Button();
  targets.set(UI_TARGETS.projectionSubmit, submit);
  submit.disabled = true;
  dispatch(keyEvent(samples.keyEventF10, samples.keyEventSecond()));
  submit.disabled = false;
  submit.inert = true;
  dispatch(keyEvent(samples.keyEventF10, samples.keyEventSecond()));
  assert.equal(state.submissions, 0);

  submit.inert = false;
  const submitEvent = keyEvent(samples.keyEventF10, samples.keyEventSecond());
  dispatch(submitEvent);
  assert.equal(state.submissions, 1);
  assert.equal(submitEvent.defaultPrevented, true);
});
