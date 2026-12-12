/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const licensingCases = {
  settingsLicencePersistence: {
    joinSecond: "ousia-licence-",
    joinSecondSettingsSqlite3: "settings.sqlite3",
    english: /** @type {const} */ ("fixture-en\n"),
    japanese: /** @type {const} */ ("契約\n"),
    document: "ja",
    join: "ja",
    revision: "old",
    readInstallerReceiptSecond: "linux",
    readInstallerReceiptFourth: "",
    acceptedIdentity: true,
    readInstallerReceiptSecondWin32: "win32",
    readInstallerReceiptThird: "C:\\Windows",
    expectedExecutable: /** @type {const} */ ("C:\\Windows\\System32\\reg.exe"),
    expectedArgs: "query",
    expectedArgsV: "/v",
    accept: "ja",
    expectedLanguage: /** @type {const} */ ("ja"),
    acceptEn: "en",
    createLicenceAcceptanceThird: "0.1.1-rc.99",
    from: () => [0xff]
  },

  settingsLicenceConfirmation: {
    languageCases: () => ["en", "ja"],
    document: /** @type {const} */ ("fixture"),
    confirmationContentSecond: "licence",
    translateSecond: () => ({ id: "ui.licence.read" }),
    translateSecondId: () => ({ id: "ui.licence.accept" }),
    translateSecond2: () => ({ id: "ui.licence.decline" })
  },

  settingsLicenceLanguageSelection: {
    style: "application",
    initialSelectedCases: () => [
      ["en", "ja"],
      ["ja", "en"]
    ],
    at: -1,
    translateSecond: () => ({ id: "ui.licence.confirm" }),
    translateSecondId: () => ({ id: "ui.licence.accept" }),
    translateSecond2: () => ({ id: "ui.licence.decline" }),
    accepted: true,
    language: "fr",
    acceptedDisabled: false,
    licenceConfirmation: "en",
    licenceConfirmationJa: "ja",
    languageJa: "ja",
    confirmationContent: "en",
    confirmationContentSecond: "quit"
  },

  settingsLicenceNativeLanguageSelection: {
    initialFirstLastCases: () => [
      ["en", "en", "ja"],
      ["ja", "ja", "en"]
    ],
    responses: 2,
    responsesValue1: 1,
    style: "system",
    licenceConfirmationSecond: "fixture",
    slice: 0,
    sliceSecond: 2,
    translateSecond: () => ({ id: "ui.licence.installer.name" }),
    expectedCancelId: /** @type {const} */ (2),
    translateSecondId: () => ({ id: "ui.licence.confirm" }),
    translateSecond2: () => ({ id: "ui.licence.decline" }),
    translateSecond3: () => ({ id: "ui.licence.accept" }),
    translateSecond4: () => ({ id: "ui.licence.installer.back" }),
    showMessageBox: () => ({ response: 2 }),
    showNativeLicenceConfirmationThird: "en",
    returnedValue: () => ({ response: 1 }),
    showMessageBoxResponse: () => ({ response: 1 })
  }
};
