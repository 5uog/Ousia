/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const licensingCases = {
  settingsLicencePersistence: {
    licenceStorageScope: "ousia-licence-",
    settingsDatabaseFilename: "settings.sqlite3",
    english: /** @type {const} */ ("fixture-en\n"),
    japanese: /** @type {const} */ ("契約\n"),
    document: "ja",
    join: "ja",
    revision: "old",
    linuxPlatform: "linux",
    emptyRegistryResponse: "",
    acceptedIdentity: true,
    windowsPlatform: "win32",
    windowsDirectory: "C:\\Windows",
    expectedExecutable: /** @type {const} */ ("C:\\Windows\\System32\\reg.exe"),
    expectedArgs: "query",
    expectedArgsV: "/v",
    accept: "ja",
    expectedLanguage: /** @type {const} */ ("ja"),
    acceptEn: "en",
    alternateProductVersion: "0.1.1-rc.99",
    from: () => [0xff]
  },

  settingsLicenceConfirmation: {
    languageCases: () => ["en", "ja"],
    document: /** @type {const} */ ("fixture"),
    licenceConfirmationKind: "licence",
    readLicenceMessage: () => ({ id: "ui.licence.read" }),
    acceptMessage: () => ({ id: "ui.licence.accept" }),
    declineMessage: () => ({ id: "ui.licence.decline" })
  },

  settingsLicenceLanguageSelection: {
    style: "application",
    initialSelectedCases: () => [
      ["en", "ja"],
      ["ja", "en"]
    ],
    at: -1,
    confirmationMessage: () => ({ id: "ui.licence.confirm" }),
    acceptMessage: () => ({ id: "ui.licence.accept" }),
    declineMessage: () => ({ id: "ui.licence.decline" }),
    accepted: true,
    language: "fr",
    acceptedDisabled: false,
    licenceConfirmation: "en",
    licenceConfirmationJa: "ja",
    languageJa: "ja",
    confirmationContent: "en",
    quitConfirmationKind: "quit"
  },

  settingsLicenceNativeLanguageSelection: {
    initialFirstLastCases: () => [
      ["en", "en", "ja"],
      ["ja", "ja", "en"]
    ],
    responses: 2,
    acceptResponseIndex: 1,
    style: "system",
    documentContent: "fixture",
    slice: 0,
    languageChoiceCount: 2,
    installerNameMessage: () => ({ id: "ui.licence.installer.name" }),
    expectedCancelId: /** @type {const} */ (2),
    confirmationMessage: () => ({ id: "ui.licence.confirm" }),
    declineMessage: () => ({ id: "ui.licence.decline" }),
    acceptMessage: () => ({ id: "ui.licence.accept" }),
    backMessage: () => ({ id: "ui.licence.installer.back" }),
    showMessageBox: () => ({ response: 2 }),
    initialLanguage: "en",
    returnedValue: () => ({ response: 1 }),
    showMessageBoxResponse: () => ({ response: 1 })
  }
};
