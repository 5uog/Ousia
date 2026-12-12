/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";

export const licensingCases = {
  distributionLicenceDocuments: {
    encodeAgreementRtf: "A{\\}\n日\u{20BB7}",
    expectedEncodeAgreementRtf: /** @type {const} */ ("{\\rtf1\\ansi\\ansicpg1252\\uc1 A\\{\\\\\\}\\par\n\\u26085?\\u-10174?\\u-8265?}\n"),
    absolute: "LICENSES/EULA.en.txt",
    absoluteEULAJaTxt: "LICENSES/EULA.ja.txt",
    distribution: /** @type {const} */ ("win32"),
    distributionSecond: /** @type {const} */ ("x64"),
    distributionDarwin: /** @type {const} */ ("darwin"),
    distributionSecondArm64: /** @type {const} */ ("arm64"),
    distributionLinux: /** @type {const} */ ("linux"),
    hasOwnSecond: "license",
    expectedProductbuild: "--resources",
    hasOwnSecondDmg: "dmg",
    expectedAdditionalLightArgs: "-cultures:en-US",
    expectedAdditionalLightArgsLoc: "-loc",
    expectedLocalization: () => /<WixLocalization Culture="en-US" Codepage="932" xmlns="http:\/\/schemas\.microsoft\.com\/wix\/2006\/localization"\/>/u
  },

  distributionLicencePkg: {
    joinSecond: "ousia-pkg-licence-",
    joinSecondResources: "Resources",
    joinSecondEnLproj: "en.lproj",
    joinThird: "License.rtf",
    joinSecondJaLproj: "ja.lproj",
    joinSecondLicenseRtf: "License.rtf",
    joinSecondDistributionXml: "distribution.xml",
    distribution: readFileSync(new URL("./pkg/distribution.fixture.xml", import.meta.url), "utf8").trimEnd(),
    expectedResult: () => /<license\b[^>]*\bfile="License\.rtf"[^>]*\/>/u,
    expectedResult2: () => /<license\b[^>]*\bmime-type="text\/rtf"[^>]*\/>/u,
    expectedResult3: () => /<pkg-ref id="io\.ousia\.desktop">io\.ousia\.desktop\.pkg<\/pkg-ref>/u,
    replace: 'mime-type="text/rtf"',
    replaceSecond: 'mime-type="text/plain"',
    replace2: 'file="License.rtf"',
    replaceSecond2: 'file="en.lproj/License.rtf"',
    bindPkgLicence: readFileSync(new URL("./pkg/missing-license.fixture.xml", import.meta.url), "utf8").trimEnd(),
    bindPkgLicence2: readFileSync(new URL("./pkg/duplicate-license.xml.invalid", import.meta.url), "utf8").trimEnd()
  },

  distributionLicenceMsi: {
    paths: () => ({ en: "C:\\A&B\\EULA.en.rtf", ja: "C:\\A&B\\EULA.ja.rtf" }),
    includes: 'Value="C:\\A&amp;B\\EULA.en.rtf"',
    includes2: 'SourceFile="C:\\A&amp;B\\EULA.ja.rtf"',
    expectedTransformed: () => /<Dialog Id="OusiaLicenceLanguageDlg"/u,
    expectedTransformed2: () => /<Dialog Id="OusiaJapaneseLicenceDlg"/u,
    expectedTransformed3: () => /\bCheckBoxPropertyRef=/u,
    matchAll: () => /<Control\b[^>]*\bType="CheckBox"[^>]*\bCheckBoxValue="1" Property="([^"\n]+)"/gu,
    expectedMap: () => ["OusiaJapaneseLicenceAccepted"],
    exec: () => /<Dialog Id="OusiaJapaneseLicenceDlg"[\s\S]*?<\/Dialog>/u,
    expectedJapanese: () => /<Condition Action="disable"><!\[CDATA\[OusiaJapaneseLicenceAccepted <> "1"\]\]><\/Condition>\s*<Condition Action="enable">OusiaJapaneseLicenceAccepted = "1"<\/Condition>/u,
    buttonDestinationCases: () => [
      ["English", "LicenseAgreementDlg"],
      ["Japanese", "OusiaJapaneseLicenceDlg"]
    ],
    regExpSecond: "u",
    matchAll2: () => /<Publish Property="([^"]+)" Value="\{\}" Order="(\d+)">1<\/Publish>/gu,
    expectedMap2: () => [
      ["LicenseAccepted", "1"],
      ["OusiaJapaneseLicenceAccepted", "2"],
      ["OUSIA_LICENCE_ACCEPTED", "3"]
    ],
    languageDialogPropertyCases: () => [
      ["en", "LicenseAgreementDlg", "LicenseAccepted"],
      ["ja", "OusiaJapaneseLicenceDlg", "OusiaJapaneseLicenceAccepted"]
    ],
    expectedTransformed4: () => /Dialog="LicenseAgreementDlg" Control="Back" Event="NewDialog" Value="OusiaLicenceLanguageDlg"/u,
    expectedTransformed5: () => /Action="OusiaRequireLicence" Before="InstallInitialize"/u,
    installerReceiptSecond: "en",
    installerReceiptSecondJa: "ja",
    bindMsiLicence: readFileSync(new URL("./wix/missing-license-dialog.fixture.xml", import.meta.url), "utf8").trimEnd(),
    joinSecond: "ousia-msi-licence-",
    joinSecondProjectWxs: "project.wxs",
    expectedResult: () => /<DialogRef Id="InstallScopeDlg"\/>/u
  },

  distributionLicenceNsis: {
    nsisLicenceIncludeSecond: () => ({ en: "en.rtf", ja: "ja.rtf" }),
    matchAll: () => /^[ \t]*!insertmacro\s+MUI_SET\s+MUI_UNIQUEID\s+(\w+)\s*\r?\n[ \t]*!insertmacro\s+MUI_PAGEDECLARATION_LICENSE\s+"([^"\n]+)"/gmu,
    expectedLength: /** @type {const} */ (2),
    expectedSort: () => ["en.rtf", "ja.rtf"],
    expectedScript: () => /^\s*!insertmacro MUI_PAGE_LICENSE\s/mu,
    includes: "LangDLL::LangDialog",
    includesWriteRegStrHKCU: "WriteRegStr HKCU",
    installerReceiptSecond: "en",
    installerReceiptSecondJa: "ja",
    expectedScript2: () => /Page Down|isUpdated/u
  },

  distributionLicenceAppimage: {
    joinSecond: "ousia appimage licence ",
    joinSecondResources: "resources",
    joinThird: "LICENSES",
    joinSecondDialogs: "dialogs",
    joinSecondDialogLog: "dialog.log",
    joinSecondOusia: "Ousia",
    spawnSync: "bash",
    spawnSyncSecond: "-e",
    spawnSyncSecondC: "-c",
    aPPIMAGESILENTINSTALL: "1",
    xDIALOGHIGHDIALOGCOMPAT: "1",
    expectedStdout: /** @type {const} */ ("launched"),
    expectedStdoutEmpty: /** @type {const} */ (""),
    run: 1,
    backendCases: () => ["zenity", "kdialog", "Xdialog"],
    chmodSyncSecond: 0o755,
    firstSecondCases: () => [
      ["en", "ja"],
      ["ja", "en"]
    ],
    runValue0: 0,
    split: () => /^selection\n/mu,
    slice: 1,
    expectedLength: /** @type {const} */ (2),
    writeFileSyncSecond: "old-revision",
    installerReceiptSecond: "ja",
    writeFileSyncSecondModified: "modified",
    anchor: readFileSync(new URL("./bash/appimage-exit-anchor.fixture.sh", import.meta.url), "utf8").trimEnd(),
    indexOf: "sha256sum",
    indexOfTrapAtexit: "trap atexit",
    bindAppImageLicence: ""
  },

  distributionLicenceNotices: {
    joinSecond: "ousia-licence-notices-",
    path: /** @type {const} */ ("node_modules/example"),
    pathVersion: () => ({ version: "1.2.3" }),
    nodeModulesOptional: () => ({ version: "1.0.0", optional: true }),
    nodeModulesDevelopment: () => ({ version: "2.0.0", dev: true }),
    joinSecondPackageJson: "package.json",
    stringify: () => ({ name: "example", version: "1.2.3" }),
    from: "Copyright © Example\nPermission notice\n",
    joinSecondLICENSE: "LICENSE",
    from2: "example@1.2.3",
    path2: () => ({ version: "2.0.0" })
  }
};
