/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { createHash } from "node:crypto";
import messages from "../../../messages/src/catalog.cjs";
import { root, load } from "../fixtures/settings/runtime.fixture.mjs";
import { openDatabase, createSettings, READ_ONLY_FIXTURE_SQL } from "../fixtures/settings/persistence.fixture.mjs";
import { fixtureVersion } from "../fixtures/settings/application.fixture.mjs";
import { errorId, translate } from "../fixtures/settings/diagnostics.fixture.mjs";

const { createLicenceAcceptance, readInstallerReceipt } = load(join(root, "src/app/startup/licensing.js"));
const { LICENCE_STORAGE, LICENSING, installerReceiptMatches } = load(join(root, "src/config/app/licensing.js"));
const { confirmationContent } = load(join(root, "src/app/ipc/services/dialogs/confirmation.js"));

test(messages.logText("test.settings.licence-persistence"), () => {
  const directory = mkdtempSync(join(tmpdir(), "ousia-licence-"));
  const documentDirectory = join(directory, "LICENSES");
  const path = join(directory, "settings.sqlite3");
  let database = openDatabase(path);
  try {
    mkdirSync(documentDirectory);
    const english = "fixture-en\n";
    const japanese = "契約\n";
    const en = join(documentDirectory, "EULA.en.txt");
    const ja = join(documentDirectory, "EULA.ja.txt");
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
