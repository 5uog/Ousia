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

const { createLicenceAcceptance, readInstallerReceipt } = load(join(root, "src/app/startup/licensing.js"));
const { LICENCE_STORAGE, LICENSING, installerReceiptMatches } = load(join(root, "src/config/app/licensing.js"));
const { isConfirmationResponse } = load(join(root, "src/config/app/desktop/dialog.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));
const { confirmationContent, licenceConfirmation, createConfirmationBroker, showNativeLicenceConfirmation } = load(join(root, "src/app/ipc/services/dialogs/confirmation.js"));

test(messages.logText("test.settings.licence-persistence"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-licence-"));
  const documentDirectory = join(directory, LICENSING.directory);
  const path = join(directory, "settings.sqlite3");
  let database = openDatabase(path);
  try {
    mkdirSync(documentDirectory);
    const english = "fixture-en\n";
    const japanese = "契約\n";
    const en = join(documentDirectory, LICENSING.documents.en);
    const ja = join(documentDirectory, LICENSING.documents.ja);
    writeFileSync(en, english);
    writeFileSync(ja, japanese);
    let settings = createSettings(database);
    let controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    assert.equal(controller.pending(), true);
    assert.equal(controller.document("ja"), japanese);
    assert.equal(settings.readTyped(LICENCE_STORAGE), null);

    const identity = {
      revision: LICENSING.revision,
      digests: { en: createHash("sha256").update(english).digest("hex"), ja: createHash("sha256").update(japanese).digest("hex") }
    };
    const token = [identity.revision, identity.digests.en, identity.digests.ja, "ja"].join(LICENSING.receipt.separator);
    assert.equal(installerReceiptMatches(identity, token), true);
    assert.equal(installerReceiptMatches({ ...identity, revision: "old" }, token), false);
    assert.equal(installerReceiptMatches({
      ...identity,
      digests: { ...identity.digests, en: identity.digests.ja }
    }, token), false);
    const receiptPath = join(directory, LICENSING.receipt.file);
    assert.equal(readInstallerReceipt(directory, "linux", undefined, () => ""), null);
    writeFileSync(receiptPath, `${token}\n`);
    const readReceipt = () => readInstallerReceipt(directory, "linux", undefined, () => "");
    const installed = createLicenceAcceptance(settings, directory, fixtureVersion, readReceipt);
    assert.equal(installed.pending(), false);
    assert.deepEqual(installed.acceptedIdentity(true), identity);
    assert.equal(settings.readTyped(LICENCE_STORAGE), null);
    rmSync(receiptPath);
    assert.equal(installed.acceptedIdentity(true), null);
    const windowsReceipt = readInstallerReceipt(directory, "win32", "C:\\Windows", (executable, args) => {
      assert.equal(executable, "C:\\Windows\\System32\\reg.exe");
      assert.deepEqual(args, ["query", `HKCU\\${LICENSING.receipt.registryKey}`, "/v", LICENSING.receipt.registryValue, `/reg:${LICENSING.receipt.registryView}`]);
      return `    ${LICENSING.receipt.registryValue}    REG_SZ    ${token}\r\n`;
    });
    assert.equal(windowsReceipt, token);

    controller.accept("ja");
    const accepted = settings.readTyped(LICENCE_STORAGE);
    assert.equal(controller.pending(), false);
    assert.equal(accepted.language, "ja");
    assert.equal(accepted.applicationVersion, fixtureVersion);
    assert.equal(accepted.digests.en, createHash("sha256").update(english).digest("hex"));
    assert.equal(accepted.digests.ja, createHash("sha256").update(japanese).digest("hex"));
    assert.equal(new Date(accepted.acceptedAt).toISOString(), accepted.acceptedAt);
    controller.accept("en");
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);

    database.close();
    database = openDatabase(path);
    settings = createSettings(database);
    assert.equal(createLicenceAcceptance(settings, directory, "0.1.1-rc.99").pending(), false);
    writeFileSync(en, `${english}changed`);
    controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    assert.equal(controller.pending(), true);
    writeFileSync(ja, `${japanese}changed`);
    assert.throws(() => controller.accept("ja"), errorId("error.licence.document"));
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);
    assert.equal(controller.pending(), true);

    controller = createLicenceAcceptance(settings, directory, fixtureVersion);
    database.exec(READ_ONLY_FIXTURE_SQL);
    assert.throws(() => controller.accept("ja"), errorId("error.storage.settings"));
    assert.equal(controller.pending(), true);
    assert.deepEqual(settings.readTyped(LICENCE_STORAGE), accepted);
    writeFileSync(ja, Buffer.from([0xff]));
    assert.throws(() => createLicenceAcceptance(settings, directory, fixtureVersion), errorId("error.licence.document"));
    rmSync(ja);
    assert.throws(() => createLicenceAcceptance(settings, directory, fixtureVersion), errorId("error.licence.document"));
  } finally {
    database.close();
    rmSync(directory, { recursive: true, force: true });
  }
});

test(messages.logText("test.settings.licence-confirmation"), () => {
  for (const language of ["en", "ja"]) {
    const document = "fixture";
    const application = confirmationContent(language, "licence", document);
    const system = confirmationContent(language, "licence");
    assert.equal(application.document, document);
    assert.equal(application.detail, undefined);
    assert.equal(system.document, undefined);
    assert.equal(system.detail, translate(language, { id: "ui.licence.read" }));
    assert.equal(application.accept, translate(language, { id: "ui.licence.accept" }));
    assert.equal(application.cancel, translate(language, { id: "ui.licence.decline" }));
    assert.equal(application.accept, system.accept);
    assert.equal(application.cancel, system.cancel);
  }
});

test(messages.logText("test.settings.licence-language-selection"), async () => {
  const documents = Object.fromEntries(LANGUAGES.map((language) => [language, readFileSync(requirePath(join(LICENSING.directory, LICENSING.documents[language])), "utf8")]));
  const requests = [];
  const broker = createConfirmationBroker({
    style: () => "application",
    native: async () => assert.fail(),
    send: (request) => requests.push(request)
  });
  const nativeLicence = async () => assert.fail();
  const flush = () => new Promise((resolve) => setImmediate(resolve));

  assert.notEqual(documents.en, documents.ja);
  for (const [initial, selected] of [
    ["en", "ja"],
    ["ja", "en"]
  ]) {
    const pending = broker.requestLicence(licenceConfirmation(initial, (language) => documents[language]), nativeLicence);
    await flush();
    const request = requests.at(-1);
    assert.equal(request.licence.initialLanguage, initial);
    assert.equal(request.document, documents[initial]);
    for (const language of LANGUAGES) {
      const content = request.licence.contents[language];
      assert.equal(content.document, documents[language]);
      assert.equal(content.message, translate(language, { id: "ui.licence.confirm" }));
      assert.equal(content.accept, translate(language, { id: "ui.licence.accept" }));
      assert.equal(content.cancel, translate(language, { id: "ui.licence.decline" }));
    }
    assert.equal(broker.respond({ id: request.id, accepted: true }), false);
    assert.equal(broker.respond({ id: request.id + 1, accepted: true, language: selected }), false);
    assert.equal(isConfirmationResponse({ id: request.id, accepted: true, language: "fr" }), false);
    assert.equal(isConfirmationResponse({ id: request.id, accepted: false, language: selected }), false);
    const response = { id: request.id, accepted: true, language: selected };
    assert.equal(isConfirmationResponse(response), true);
    assert.equal(broker.respond(response), true);
    assert.equal(await pending, selected);
    assert.equal(broker.respond(response), false);
  }

  const declined = broker.requestLicence(licenceConfirmation("en", (language) => documents[language]), nativeLicence);
  await flush();
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: false }), true);
  assert.equal(await declined, null);

  const interrupted = broker.requestLicence(licenceConfirmation("ja", (language) => documents[language]), nativeLicence);
  await flush();
  broker.invalidate();
  await assert.rejects(interrupted, errorId("error.app.confirmation.unavailable"));
  assert.equal(broker.respond({ id: requests.at(-1).id, accepted: true, language: "ja" }), false);

  const ordinary = broker.request(confirmationContent("en", "quit"));
  await flush();
  const id = requests.at(-1).id;
  assert.equal(broker.respond({ id, accepted: true, language: "ja" }), false);
  assert.equal(broker.respond({ id, accepted: true }), true);
  assert.equal(await ordinary, true);
  broker.dispose();
});

test(messages.logText("test.settings.licence-native-language-selection"), async () => {
  for (const [initial, first, last] of [
    ["en", "en", "ja"],
    ["ja", "ja", "en"]
  ]) {
    const observed = [];
    const opened = [];
    const responses = [LANGUAGES.indexOf(first), 2, LANGUAGES.indexOf(last), 1];
    const dialog = {
      showMessageBox: async (options) => {
        observed.push(options);
        return { response: responses.shift() };
      }
    };
    const broker = createConfirmationBroker({
      style: () => "system",
      native: async () => assert.fail(),
      send: () => assert.fail()
    });
    const accepted = await broker.requestLicence(licenceConfirmation(initial, () => "fixture"), (current) => showNativeLicenceConfirmation(dialog, () => null, initial, async (language) => {
      opened.push(language);
    }, current));
    broker.dispose();
    assert.equal(accepted, last);
    assert.deepEqual(opened, [first, last]);
    assert.equal(responses.length, 0);
    for (const choice of [observed[0], observed[2]]) {
      assert.deepEqual(choice.buttons.slice(0, 2), LANGUAGES.map((language) => translate(language, { id: "ui.licence.installer.name" })));
      assert.equal(choice.cancelId, 2);
    }
    for (const [options, language] of [
      [observed[1], first],
      [observed[3], last]
    ]) {
      assert.equal(options.message, translate(language, { id: "ui.licence.confirm" }));
      assert.deepEqual(options.buttons, [translate(language, { id: "ui.licence.decline" }), translate(language, { id: "ui.licence.accept" }), translate(language, { id: "ui.licence.installer.back" })]);
      assert.equal(options.cancelId, 0);
    }
  }

  const cancelled = {
    showMessageBox: async () => ({ response: 2 })
  };
  assert.equal(await showNativeLicenceConfirmation(cancelled, () => null, "en", async () => assert.fail(), () => true), null);

  let current = true;
  const stale = {
    showMessageBox: async () => {
      current = false;
      return { response: 1 };
    }
  };
  assert.equal(await showNativeLicenceConfirmation(stale, () => null, "en", async () => assert.fail(), () => current), null);

  const failure = new Error();
  const selected = {
    showMessageBox: async () => ({ response: 1 })
  };
  await assert.rejects(showNativeLicenceConfirmation(selected, () => null, "en", async () => {
    throw failure;
  }, () => true), (error) => error === failure);
});
