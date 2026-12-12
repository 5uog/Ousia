/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const licensingCases = {
  distributionLicenceDocuments: {
    agreementText: readFileSync(new URL("./documents/rtf-escaping-input.txt", import.meta.url), "utf8").replace(/\n$/u, ""),
    escapedAgreementRtf: readFileSync(new URL("./documents/rtf-escaping-expected.rtf", import.meta.url), "utf8"),
    englishDocument: "LICENSES/EULA.en.txt",
    japaneseDocument: "LICENSES/EULA.ja.txt",
    windowsPlatform: /** @type {const} */ ("win32"),
    x64Architecture: /** @type {const} */ ("x64"),
    macPlatform: /** @type {const} */ ("darwin"),
    arm64Architecture: /** @type {const} */ ("arm64"),
    linuxPlatform: /** @type {const} */ ("linux"),
    embeddedLicenseKey: "license",
    resourcesArgument: "--resources",
    dmgConfigurationKey: "dmg",
    cultureArgument: "-cultures:en-US",
    localizationArgument: "-loc",
    localizationPattern: () => /<WixLocalization Culture="en-US" Codepage="932" xmlns="http:\/\/schemas\.microsoft\.com\/wix\/2006\/localization"\/>/u
  },

  distributionLicencePkg: {
    temporaryScope: "ousia-pkg-licence-",
    resourcesDirectory: "Resources",
    englishLocalizationDirectory: "en.lproj",
    localizedLicenseFilename: "License.rtf",
    japaneseLocalizationDirectory: "ja.lproj",
    globalLicenseFilename: "License.rtf",
    distributionFilename: "distribution.xml",
    distributionDocument: readFileSync(new URL("./pkg/distribution.fixture.xml", import.meta.url), "utf8").trimEnd(),
    licenseFilePattern: () => /<license\b[^>]*\bfile="License\.rtf"[^>]*\/>/u,
    licenseMimeTypePattern: () => /<license\b[^>]*\bmime-type="text\/rtf"[^>]*\/>/u,
    packageReferencePattern: () => /<pkg-ref id="io\.ousia\.desktop">io\.ousia\.desktop\.pkg<\/pkg-ref>/u,
    validMimeAttribute: 'mime-type="text/rtf"',
    invalidMimeAttribute: 'mime-type="text/plain"',
    validFileAttribute: 'file="License.rtf"',
    invalidFileAttribute: 'file="en.lproj/License.rtf"',
    missingLicenseDocument: readFileSync(new URL("./pkg/missing-license.fixture.xml", import.meta.url), "utf8").trimEnd(),
    duplicateLicenseDocument: readFileSync(new URL("./pkg/duplicate-license.xml.invalid", import.meta.url), "utf8").trimEnd()
  },

  distributionLicenceMsi: {
    agreementPaths: () => ({ en: "C:\\A&B\\EULA.en.rtf", ja: "C:\\A&B\\EULA.ja.rtf" }),
    escapedEnglishPathAttribute: 'Value="C:\\A&amp;B\\EULA.en.rtf"',
    escapedJapanesePathAttribute: 'SourceFile="C:\\A&amp;B\\EULA.ja.rtf"',
    languageDialogPattern: () => /<Dialog Id="OusiaLicenceLanguageDlg"/u,
    japaneseDialogPattern: () => /<Dialog Id="OusiaJapaneseLicenceDlg"/u,
    obsoleteCheckboxReferencePattern: () => /\bCheckBoxPropertyRef=/u,
    checkboxPropertyPattern: () => /<Control\b[^>]*\bType="CheckBox"[^>]*\bCheckBoxValue="1" Property="([^"\n]+)"/gu,
    expectedCheckboxProperties: () => ["OusiaJapaneseLicenceAccepted"],
    japaneseDialogBodyPattern: () => /<Dialog Id="OusiaJapaneseLicenceDlg"[\s\S]*?<\/Dialog>/u,
    japaneseAcceptanceConditionPattern: () => /<Condition Action="disable"><!\[CDATA\[OusiaJapaneseLicenceAccepted <> "1"\]\]><\/Condition>\s*<Condition Action="enable">OusiaJapaneseLicenceAccepted = "1"<\/Condition>/u,
    buttonDestinationCases: () => [
      ["English", "LicenseAgreementDlg"],
      ["Japanese", "OusiaJapaneseLicenceDlg"]
    ],
    languageControlPattern: (button) => new RegExp(`<Control Id="${button}"[^>]*>([\\s\\S]*?)</Control>`, "u"),
    destinationPublication: (destination) => `<Publish Event="NewDialog" Value="${destination}" Order="4">1</Publish>`,
    receiptPublication: (dialog, property, receipt) => `<Publish Dialog="${dialog}" Control="Next" Property="OUSIA_LICENCE_ACCEPTED" Value="${receipt}" Order="2">${property} = "1"</Publish>`,
    scopePublication: (dialog, property) => `<Publish Dialog="${dialog}" Control="Next" Event="NewDialog" Value="InstallScopeDlg" Order="3"><![CDATA[${property} = "1"]]></Publish>`,
    propertyResetPattern: () => /<Publish Property="([^"]+)" Value="\{\}" Order="(\d+)">1<\/Publish>/gu,
    expectedPropertyResetOrder: () => [
      ["LicenseAccepted", "1"],
      ["OusiaJapaneseLicenceAccepted", "2"],
      ["OUSIA_LICENCE_ACCEPTED", "3"]
    ],
    languageDialogPropertyCases: () => [
      ["en", "LicenseAgreementDlg", "LicenseAccepted"],
      ["ja", "OusiaJapaneseLicenceDlg", "OusiaJapaneseLicenceAccepted"]
    ],
    backNavigationPattern: () => /Dialog="LicenseAgreementDlg" Control="Back" Event="NewDialog" Value="OusiaLicenceLanguageDlg"/u,
    requiredAcceptanceActionPattern: () => /Action="OusiaRequireLicence" Before="InstallInitialize"/u,
    englishLanguage: "en",
    japaneseLanguage: "ja",
    missingDialogDocument: readFileSync(new URL("./wix/missing-license-dialog.fixture.xml", import.meta.url), "utf8").trimEnd(),
    temporaryScope: "ousia-msi-licence-",
    projectFilename: "project.wxs",
    scopeDialogPattern: () => /<DialogRef Id="InstallScopeDlg"\/>/u
  },

  distributionLicenceNsis: {
    agreementPaths: () => ({ en: "en.rtf", ja: "ja.rtf" }),
    licensePagePattern: () => /^[ \t]*!insertmacro\s+MUI_SET\s+MUI_UNIQUEID\s+(\w+)\s*\r?\n[ \t]*!insertmacro\s+MUI_PAGEDECLARATION_LICENSE\s+"([^"\n]+)"/gmu,
    licensePageCount: /** @type {const} */ (2),
    expectedAgreementPaths: () => ["en.rtf", "ja.rtf"],
    obsoleteLicensePagePattern: () => /^\s*!insertmacro MUI_PAGE_LICENSE\s/mu,
    languageDialogCommand: "LangDLL::LangDialog",
    receiptRegistryCommand: "WriteRegStr HKCU",
    englishLanguage: "en",
    japaneseLanguage: "ja",
    obsoleteNavigationPattern: () => /Page Down|isUpdated/u
  },

  distributionLicenceAppimage: {
    temporaryScope: "ousia appimage licence ",
    resourcesDirectory: "resources",
    licensesDirectory: "LICENSES",
    dialogDirectory: "dialogs",
    dialogLogFilename: "dialog.log",
    applicationDirectory: "Ousia",
    shellExecutable: "bash",
    exitOnErrorArgument: "-e",
    commandArgument: "-c",
    silentInstallFlag: "1",
    dialogCompatibilityFlag: "1",
    launchCommand: readFileSync(new URL("./bash/appimage-launch.fixture.sh", import.meta.url), "utf8").replace(/\n$/u, ""),
    initialLanguage: "en",
    finalLanguage: "ja",
    launchedOutput: /** @type {const} */ ("launched"),
    blockedOutput: /** @type {const} */ (""),
    blockedExitStatus: 1,
    backendCases: () => ["zenity", "kdialog", "Xdialog"],
    executablePermissions: 0o755,
    languageSelectionCases: () => [
      ["en", "ja"],
      ["ja", "en"]
    ],
    successfulExitStatus: 0,
    selectionBoundaryPattern: () => /^selection\n/mu,
    firstSelectionIndex: 1,
    selectionCount: /** @type {const} */ (2),
    obsoleteReceipt: "old-revision",
    receiptLanguage: "ja",
    modifiedAgreementText: "modified",
    anchor: readFileSync(new URL("./bash/appimage-exit-anchor.fixture.sh", import.meta.url), "utf8").trimEnd(),
    checksumCommand: "sha256sum",
    exitTrapCommand: "trap atexit",
    missingAnchorDocument: ""
  },

  distributionLicenceNotices: {
    temporaryScope: "ousia-licence-notices-",
    runtimePackagePath: /** @type {const} */ ("node_modules/example"),
    runtimePackageMetadata: () => ({ version: "1.2.3" }),
    optionalPackagePath: "node_modules/optional",
    developmentPackagePath: "node_modules/development",
    optionalPackageMetadata: () => ({ version: "1.0.0", optional: true }),
    developmentPackageMetadata: () => ({ version: "2.0.0", dev: true }),
    manifestFilename: "package.json",
    runtimePackageManifest: () => ({ name: "example", version: "1.2.3" }),
    licenseNoticeText: "Copyright © Example\nPermission notice\n",
    licenseFilename: "LICENSE",
    expectedPackageIdentity: "example@1.2.3",
    incompatiblePackageMetadata: () => ({ version: "2.0.0" })
  }
};
