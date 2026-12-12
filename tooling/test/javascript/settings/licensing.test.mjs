/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { root, load } from "../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../fixtures/settings/persistence.fixture.mjs";
import { fixtureVersion } from "../fixtures/settings/application.fixture.mjs";
import { errorId, translate } from "../fixtures/settings/diagnostics.fixture.mjs";
import { licensingCases as testData } from "../fixtures/settings/licensing.fixture.mjs";

const { createLicenceAcceptance, readInstallerReceipt } = load(join(root, "src/app/startup/licensing.js"));
const { LICENCE_STORAGE, LICENSING, installerReceiptMatches } = load(join(root, "src/config/app/licensing.js"));
const { isConfirmationResponse } = load(join(root, "src/config/app/desktop/dialog.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));
const { confirmationContent, licenceConfirmation, createConfirmationBroker, showNativeLicenceConfirmation } = load(join(root, "src/app/ipc/services/dialogs/confirmation.js"));

test(messages.logText("test.settings.licence-persistence"), () => {
  const samples = testData.settingsLicencePersistence;
  const directory = mkdtempSync(join(tmpdir(), samples.joinSecond));
  const documentDirectory = join(directory, LICENSING.directory);
  const path = join(directory, samples.joinSecondSettingsSqlite3);
  let database = openDatabase(path);
  try {
    mkdirSync(documentDirectory);
    const english = samples.english;
    const japanese = samples.japanese;
    const en = join(documentDirectory, LICENSING.documents.en);
    const ja = join(documentDirectory, LICENSING.documents.ja);
    writeFileSync(en, english);
    writeFileSync(ja, japanese);
    let settings = createSettings(database);
    let controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    assert.equal(controller.pending(), true);
    assert.equal(controller.document(samples.document), japanese);
    assert.equal(settings.readTyped(LICENCE_STORAGE), null);

    const identity = {
      revision: LICENSING.revision,
      digests: { en: createHash("sha256").update(english).digest("hex"), ja: createHash("sha256").update(japanese).digest("hex") }
    };
    const token = [identity.revision, identity.digests.en, identity.digests.ja, samples.join].join(LICENSING.receipt.separator);
    assert.equal(installerReceiptMatches(identity, token), true);
    assert.equal(installerReceiptMatches({ ...identity, revision: samples.revision }, token), false);
    assert.equal(installerReceiptMatches({
      ...identity,
      digests: { ...identity.digests, en: identity.digests.ja }
    }, token), false);
    const receiptPath = join(directory, LICENSING.receipt.file);
    assert.equal(readInstallerReceipt(directory, samples.readInstallerReceiptSecond, undefined, () => samples.readInstallerReceiptFourth), null);
    writeFileSync(receiptPath, `${token}\n`);
    const readReceipt = () => readInstallerReceipt(directory, samples.readInstallerReceiptSecond, undefined, () => samples.readInstallerReceiptFourth);
    const installed = createLicenceAcceptance(settings, directory, fixtureVersion, readReceipt);
    assert.equal(installed.pending(), false);
    assert.deepEqual(installed.acceptedIdentity(samples.acceptedIdentity), identity);
    assert.equal(settings.readTyped(LICENCE_STORAGE), null);
    rmSync(receiptPath);
    assert.equal(installed.acceptedIdentity(samples.acceptedIdentity), null);
    const windowsReceipt = readInstallerReceipt(directory, samples.readInstallerReceiptSecondWin32, samples.readInstallerReceiptThird, (executable, args) => {
      assert.equal(executable, samples.expectedExecutable);
      assert.deepEqual(args, [samples.expectedArgs, `HKCU\\${LICENSING.receipt.registryKey}`, samples.expectedArgsV, LICENSING.receipt.registryValue, `/reg:${LICENSING.receipt.registryView}`]);
      return `    ${LICENSING.receipt.registryValue}    REG_SZ    ${token}\r\n`;
    });
    assert.equal(windowsReceipt, token);

    controller.accept(samples.accept);
    const accepted = settings.readTyped(LICENCE_STORAGE);
    assert.equal(controller.pending(), false);
    assert.equal(accepted.language, samples.expectedLanguage);
    assert.equal(accepted.applicationVersion, fixtureVersion);
    assert.equal(accepted.digests.en, createHash("sha256").update(english).digest("hex"));
    assert.equal(accepted.digests.ja, createHash("sha256").update(japanese).digest("hex"));
    assert.equal(new Date(accepted.acceptedAt).toISOString(), accepted.acceptedAt);
    controller.accept(samples.acceptEn);
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);

    database.close();
    database = openDatabase(path);
    settings = createSettings(database);
    assert.equal(createLicenceAcceptance(settings, directory, samples.createLicenceAcceptanceThird).pending(), false);
    writeFileSync(en, `${english}changed`);
    controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    assert.equal(controller.pending(), true);
    writeFileSync(ja, `${japanese}changed`);
    assert.throws(() => controller.accept(samples.accept), errorId("error.licence.document"));
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);
    assert.equal(controller.pending(), true);

    controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => controller.accept(samples.accept), errorId("error.storage.settings"));
    assert.equal(controller.pending(), true);
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);
    writeFileSync(ja, Buffer.from(samples.from()));
    assert.throws(() => createLicenceAcceptance(settings, directory, fixtureVersion), errorId("error.licence.document"));
    rmSync(ja);
    assert.throws(() => createLicenceAcceptance(settings, directory, fixtureVersion), errorId("error.licence.document"));
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.licence-confirmation"), () => {
  const samples = testData.settingsLicenceConfirmation;
  for (const language of samples.languageCases()) {
    const document = samples.document;
    const application = confirmationContent(language, samples.confirmationContentSecond, document);
    const system = confirmationContent(language, samples.confirmationContentSecond);
    assert.equal(application.document, document);
    assert.equal(application.detail, undefined);
    assert.equal(system.document, undefined);
    assert.equal(system.detail, translate(language, samples.translateSecond()));
    assert.equal(application.accept, translate(language, samples.translateSecondId()));
    assert.equal(application.cancel, translate(language, samples.translateSecond2()));
    assert.equal(application.accept, system.accept);
    assert.equal(application.cancel, system.cancel);
  }
});

test(messages.logText("test.settings.licence-language-selection"), async () => {
  const samples = testData.settingsLicenceLanguageSelection;
  const documents = Object.fromEntries(LANGUAGES.map((language) => [language, readFileSync(requirePath(join(LICENSING.directory, LICENSING.documents[language])), "utf8")]));
  const requests = [];
  const broker = createConfirmationBroker({
    style: () => samples.style,
    native: async () => assert.fail(),
    send: (request) => requests.push(request)
  });
  const nativeLicence = async () => assert.fail();
  const flush = () => new Promise((resolve) => setImmediate(resolve));

  assert.notEqual(documents.en, documents.ja);
  for (const [initial, selected] of samples.initialSelectedCases()) {
    const pending = broker.requestLicence(licenceConfirmation(initial, (language) => documents[language]), nativeLicence);
    await flush();
    const request = requests.at(samples.at);
    assert.equal(request.licence.initialLanguage, initial);
    assert.equal(request.document, documents[initial]);
    for (const language of LANGUAGES) {
      const content = request.licence.contents[language];
      assert.equal(content.document, documents[language]);
      assert.equal(content.message, translate(language, samples.translateSecond()));
      assert.equal(content.accept, translate(language, samples.translateSecondId()));
      assert.equal(content.cancel, translate(language, samples.translateSecond2()));
    }
    assert.equal(broker.respond({ id: request.id, accepted: samples.accepted }), false);
    assert.equal(broker.respond({ id: request.id + 1, accepted: samples.accepted, language: selected }), false);
    assert.equal(isConfirmationResponse({ id: request.id, accepted: samples.accepted, language: samples.language }), false);
    assert.equal(isConfirmationResponse({ id: request.id, accepted: samples.acceptedDisabled, language: selected }), false);
    const response = { id: request.id, accepted: samples.accepted, language: selected };
    assert.equal(isConfirmationResponse(response), true);
    assert.equal(broker.respond(response), true);
    assert.equal(await pending, selected);
    assert.equal(broker.respond(response), false);
  }

  const declined = broker.requestLicence(licenceConfirmation(samples.licenceConfirmation, (language) => documents[language]), nativeLicence);
  await flush();
  assert.equal(broker.respond({ id: requests.at(samples.at).id, accepted: samples.acceptedDisabled }), true);
  assert.equal(await declined, null);

  const interrupted = broker.requestLicence(licenceConfirmation(samples.licenceConfirmationJa, (language) => documents[language]), nativeLicence);
  await flush();
  broker.invalidate();
  await assert.rejects(interrupted, errorId("error.app.confirmation.unavailable"));
  assert.equal(broker.respond({ id: requests.at(samples.at).id, accepted: samples.accepted, language: samples.languageJa }), false);

  const ordinary = broker.request(confirmationContent(samples.confirmationContent, samples.confirmationContentSecond));
  await flush();
  const id = requests.at(samples.at).id;
  assert.equal(broker.respond({ id, accepted: samples.accepted, language: samples.languageJa }), false);
  assert.equal(broker.respond({ id, accepted: samples.accepted }), true);
  assert.equal(await ordinary, true);
  broker.dispose();
});

test(messages.logText("test.settings.licence-native-language-selection"), async () => {
  const samples = testData.settingsLicenceNativeLanguageSelection;
  for (const [initial, first, last] of samples.initialFirstLastCases()) {
    const observed = [];
    const opened = [];
    const responses = [LANGUAGES.indexOf(first), samples.responses, LANGUAGES.indexOf(last), samples.responsesValue1];
    const dialog = {
      showMessageBox: async (options) => {
        observed.push(options);
        return { response: responses.shift() };
      }
    };
    const broker = createConfirmationBroker({
      style: () => samples.style,
      native: async () => assert.fail(),
      send: () => assert.fail()
    });
    const accepted = await broker.requestLicence(licenceConfirmation(initial, () => samples.licenceConfirmationSecond), (current) => showNativeLicenceConfirmation(dialog, () => null, initial, async (language) => {
      opened.push(language);
    }, current));
    broker.dispose();
    assert.equal(accepted, last);
    assert.deepEqual(opened, [first, last]);
    assert.equal(responses.length, 0);
    for (const choice of [observed[0], observed[2]]) {
      assert.deepEqual(choice.buttons.slice(samples.slice, samples.sliceSecond), LANGUAGES.map((language) => translate(language, samples.translateSecond())));
      assert.equal(choice.cancelId, samples.expectedCancelId);
    }
    for (const [options, language] of [
      [observed[1], first],
      [observed[3], last]
    ]) {
      assert.equal(options.message, translate(language, samples.translateSecondId()));
      assert.deepEqual(options.buttons, [translate(language, samples.translateSecond2()), translate(language, samples.translateSecond3()), translate(language, samples.translateSecond4())]);
      assert.equal(options.cancelId, 0);
    }
  }

  const cancelled = {
    showMessageBox: async () => (samples.showMessageBox())
  };
  assert.equal(await showNativeLicenceConfirmation(cancelled, () => null, samples.showNativeLicenceConfirmationThird, async () => assert.fail(), () => true), null);

  let current = true;
  const stale = {
    showMessageBox: async () => {
      current = false;
      return samples.returnedValue();
    }
  };
  assert.equal(await showNativeLicenceConfirmation(stale, () => null, samples.showNativeLicenceConfirmationThird, async () => assert.fail(), () => current), null);

  const failure = new Error();
  const selected = {
    showMessageBox: async () => (samples.showMessageBoxResponse())
  };
  await assert.rejects(showNativeLicenceConfirmation(selected, () => null, samples.showNativeLicenceConfirmationThird, async () => {
    throw failure;
  }, () => true), (error) => error === failure);
});
