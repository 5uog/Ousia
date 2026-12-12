/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import messages from "../../../tooling/messages/src/catalog.cjs";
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
  assert.equal(canonicalShortcut(samples.unorderedModifierBinding), samples.normalizedModifierBinding);
  assert.equal(canonicalShortcut(samples.duplicateModifierBinding), null);
  assert.equal(canonicalShortcut(samples.lowercaseKeyBinding), samples.normalizedLetterBinding);
  assert.equal(canonicalShortcut(samples.highestSupportedFunctionBinding), samples.normalizedHighestFunctionBinding);
  assert.equal(canonicalShortcut(samples.unsupportedFunctionBinding), null);
  assert.equal(canonicalShortcut(samples.literalPlusBinding), samples.normalizedPlusBinding);
  assert.equal(canonicalShortcut(samples.missingKeyBinding), null);
  assert.equal(canonicalShortcut(samples.commandAliasBinding), samples.normalizedCommandBinding);

  const japanese = keyEvent(samples.layoutDependentKey, samples.controlModifier());
  const english = keyEvent(samples.layoutDependentKey, samples.controlShiftModifiers());
  assert.equal(shortcutFromEvent(japanese), samples.japaneseLayoutBinding);
  assert.equal(shortcutFromEvent(english), samples.englishLayoutBinding);
  assert.equal(shortcutFromEvent(keyEvent(samples.spaceKey, samples.controlModifier())), samples.spaceBinding);
  assert.equal(shortcutFromEvent(keyEvent(samples.plusKey, samples.controlModifier())), samples.plusBinding);
  assert.equal(shortcutFromEvent({ ...japanese, isComposing: samples.compositionActive }), null);
  assert.equal(shortcutFromEvent({ ...japanese, getModifierState: samples.altGraphModifier }), null);
  assert.equal(shortcutFromEvent(keyEvent(samples.deadKey)), null);

  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.mac).includes(samples.macQuitBinding), true);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.windows).includes(samples.macQuitBinding), false);
  assert.equal(reservedShortcuts(DESKTOP_PLATFORMS.linux).includes(samples.navigationReservedBinding), true);
  for (const platform of Object.values(DESKTOP_PLATFORMS)) assert.ok(reservedShortcuts(platform).includes(samples.searchReservedBinding));
});

test(messages.logText("test.settings.shortcuts.validation"), () => {
  const samples = testData.shortcutsValidation;
  const binding = samples.binding;
  assert.equal(isShortcuts(DEFAULT_SHORTCUTS), true);
  assert.deepEqual(SHORTCUTS.migrate(samples.legacySchema, { ...DEFAULT_SHORTCUTS, jobs: samples.legacyReservedAssignment, logs: binding }), {
    ok: samples.migrationAccepted,
    value: { ...DEFAULT_SHORTCUTS, logs: binding }
  });
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(samples.legacySchema, samples.legacyReservedGlobalBinding), samples.clearedGlobalBinding());
  assert.deepEqual(GLOBAL_SHORTCUT.migrate(samples.legacySchema, binding), { ok: samples.migrationAccepted, value: binding });
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: binding, logs: binding }), false);
  assert.equal(isShortcuts({ ...DEFAULT_SHORTCUTS, jobs: samples.noncanonicalAssignment }), false);
  assert.equal(isRequest(samples.changeOperation, {
    version: CONTRACT_VERSION,
    input: { action: samples.unknownAction, expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), false);
  assert.equal(isRequest(samples.changeOperation, {
    version: CONTRACT_VERSION,
    input: { action: samples.validAction, expectedRevision: INITIAL_SETTING_REVISION, value: binding }
  }), true);
  assert.equal(isRequest(samples.changeOperation, {
    version: CONTRACT_VERSION,
    input: { action: samples.validAction, expectedRevision: INITIAL_SETTING_REVISION, value: binding, extra: samples.unexpectedField }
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
    assert.throws(() => service.change({ action: samples.changedAction, expectedRevision: revision, value: samples.macReservedBinding }), errorId(samples.shortcutConflict));
    assert.throws(() => service.change({ action: samples.changedAction, expectedRevision: revision, value: samples.navigationReservedBinding }), errorId(samples.shortcutConflict));
    assert.throws(() => service.change({ action: samples.changedAction, expectedRevision: revision, value: samples.searchReservedBinding }), errorId(samples.shortcutConflict));

    const saved = service.change({ action: samples.changedAction, expectedRevision: revision, value: binding });
    assert.equal(saved.id, samples.savedLogId);
    for (const language of LANGUAGES) {
      const rendered = translate(language, saved);
      assert.equal(rendered.includes(binding), true);
      assert.doesNotMatch(rendered, samples.unexpandedPlaceholderPattern());
    }

    revision = service.snapshot().record.revision;
    assert.equal(service.observe(INITIAL_SETTING_REVISION), false);
    assert.equal(service.observe(revision), true);
    assert.equal(service.observe(revision), false);
    assert.equal(service.clearObservation(), true);
    assert.equal(service.change({ action: samples.changedAction, expectedRevision: revision, value: binding }), null);
    assert.throws(() => service.change({ action: samples.conflictingAction, expectedRevision: revision, value: binding }), errorId(samples.shortcutConflict));
    assert.throws(() => service.change({ action: samples.changedAction, expectedRevision: INITIAL_SETTING_REVISION, value: samples.clearedBinding }), errorId(samples.staleRevisionError));
  } finally {
    database.close();
  }

  assert.throws(() => service.change({ action: samples.changedAction, expectedRevision: revision, value: samples.clearedBinding }), errorId(samples.closedStorageError));
  assert.equal(service.snapshot().record.value.jobs, binding);

  const reopened = openDatabase(shortcutDatabase);
  try {
    const restored = createShortcuts(createSettings(reopened));
    assert.equal(restored.snapshot().record.value.jobs, binding);
    assert.equal(restored.snapshot().effectiveRevision, null);
    assert.equal(restored.change({ action: samples.changedAction, expectedRevision: revision, value: samples.clearedBinding }).id, samples.clearedLogId);
    assert.deepEqual(restored.snapshot().record.value, DEFAULT_SHORTCUTS);
  } finally {
    reopened.close();
  }
});

test(messages.logText("test.settings.shortcuts.dispatch"), (context) => {
  const samples = testData.shortcutsDispatch;
  const { state, targets, Element, Input, Button } = installShortcutDom(context, SHORTCUT_INTERACTION);
  const assignments = { ...DEFAULT_SHORTCUTS, jobs: samples.jobsBinding, search: samples.searchBinding, calculate: samples.calculateBinding };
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
    samples.repeatedEvent(),
    samples.composingEvent(),
    samples.handledEvent(),
    samples.altGraphEvent()
  ]) dispatch(keyEvent(samples.jobsKey, { ctrlKey: samples.controlPressed, ...overrides }));
  state.modal = true;
  dispatch(keyEvent(samples.jobsKey, samples.controlModifier()));
  assert.deepEqual(navigation, samples.blockedNavigation());

  state.modal = false;
  const navigateEvent = keyEvent(samples.jobsKey, samples.controlModifier());
  dispatch(navigateEvent);
  assert.deepEqual(navigation, samples.successfulNavigation());
  assert.equal(navigateEvent.defaultPrevented, true);

  const absent = keyEvent(samples.searchKey, samples.controlModifier());
  dispatch(absent);
  assert.equal(absent.defaultPrevented, false);
  targets.set(UI_TARGETS.globalSearch, input);
  dispatch(keyEvent(samples.searchKey, samples.controlModifier()));
  assert.equal(state.activeElement, input);

  const submit = new Button();
  targets.set(UI_TARGETS.projectionSubmit, submit);
  submit.disabled = true;
  dispatch(keyEvent(samples.calculateKey, samples.controlModifier()));
  submit.disabled = false;
  submit.inert = true;
  dispatch(keyEvent(samples.calculateKey, samples.controlModifier()));
  assert.equal(state.submissions, samples.blockedSubmissionCount);

  submit.inert = false;
  const submitEvent = keyEvent(samples.calculateKey, samples.controlModifier());
  dispatch(submitEvent);
  assert.equal(state.submissions, samples.successfulSubmissionCount);
  assert.equal(submitEvent.defaultPrevented, true);
});
