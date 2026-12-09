/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { NSIS_LICENCE_LANGUAGES } from "../../../config/nsis.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";

const quote = (value) => `"${value.replace(/\$/gu, "$$$$").replace(/"/gu, "$\\\"")}"`;

export function nsisLicenceInclude(identity, paths) {
  const { registryKey, registryValue, registryView } = LICENCE_RESOURCES.receipt;
  const key = quote(registryKey);
  const value = quote(registryValue);
  const pages = Object.entries(NSIS_LICENCE_LANGUAGES);
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  const enToken = quote(installerReceipt(identity, "en"));
  const jaToken = quote(installerReceipt(identity, "ja"));
  const languageChoices = pages.map(([language, definition]) => `  Push ${definition.lcid}\n  Push ${quote(LICENCE_LABELS[language]["ui.licence.installer.name"])}`).join("\n");

  const sections = [
    `!ifndef BUILD_UNINSTALLER
Var OusiaLicenceAccepted
Var OusiaLicenceLanguage
!macro customWelcomePage`,

    `Function OusiaLicenceRead
  Push $R0
  StrCpy $OusiaLicenceAccepted "0"
  SetRegView ${registryView}
  ReadRegStr $R0 HKCU ${key} ${value}
  \${If} $R0 == ${enToken}
  \${OrIf} $R0 == ${jaToken}
    StrCpy $OusiaLicenceAccepted "1"
  \${EndIf}
  \${If} $OusiaLicenceAccepted != "1"
  \${AndIf} \${UAC_IsInnerInstance}
    !insertmacro UAC_AsUser_GetGlobalVar $OusiaLicenceAccepted
  \${EndIf}
  Pop $R0
FunctionEnd`,

    `Function OusiaLicenceChoose
  Call OusiaLicenceRead
  \${If} $OusiaLicenceAccepted == "1"
    Return
  \${EndIf}
  Push ""
${languageChoices}
  Push A
  LangDLL::LangDialog ${quote(en["ui.licence.installer.select"])} ${quote(ja["ui.licence.installer.select"])}
  Pop $OusiaLicenceLanguage
  \${If} $OusiaLicenceLanguage != "${NSIS_LICENCE_LANGUAGES.en.lcid}"
  \${AndIf} $OusiaLicenceLanguage != "${NSIS_LICENCE_LANGUAGES.ja.lcid}"
    Abort
  \${EndIf}
FunctionEnd`
  ];

  for (const [language, definition] of pages) {
    const { name, lcid } = definition;
    const labels = LICENCE_LABELS[language];
    const token = quote(installerReceipt(identity, language));

    sections.push(`Function OusiaLicence${name}Pre
  Call OusiaLicenceRead
  \${If} $OusiaLicenceAccepted == "1"
  \${OrIf} $OusiaLicenceLanguage != "${lcid}"
    Abort
  \${EndIf}
FunctionEnd`,

      `Function OusiaLicence${name}Leave
  ClearErrors
  WriteRegStr HKCU ${key} ${value} ${token}
  \${If} \${Errors}
    MessageBox MB_ICONSTOP|MB_OK ${quote(labels["ui.licence.installer.failed"])}
    Abort
  \${EndIf}
  StrCpy $OusiaLicenceAccepted "1"
FunctionEnd`);
  }

  sections.push(`  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE OusiaLicenceChoose
  !insertmacro MUI_PAGE_WELCOME`);

  for (const [language, definition] of pages) {
    const { name } = definition;
    const labels = LICENCE_LABELS[language];

    // MUI2 derives its callback suffix from the expansion line, shared inside customWelcomePage.
    sections.push(`  !define MUI_PAGE_CUSTOMFUNCTION_PRE OusiaLicence${name}Pre
  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE OusiaLicence${name}Leave
  !define MUI_LICENSEPAGE_TEXT_TOP ${quote(labels["ui.licence.installer.read"])}
  !define MUI_LICENSEPAGE_TEXT_BOTTOM ${quote(labels["ui.licence.confirm"])}
  !define MUI_LICENSEPAGE_BUTTON ${quote(labels["ui.licence.accept"])}
  !insertmacro MUI_PAGE_INIT
  !insertmacro MUI_SET MUI_UNIQUEID OusiaLicence${name}
  !insertmacro MUI_PAGEDECLARATION_LICENSE ${quote(paths[language])}`);
  }

  sections.push("!macroend", `!macro customInit
  Call OusiaLicenceRead
  \${If} \${Silent}
  \${AndIf} $OusiaLicenceAccepted != "1"
    SetErrorLevel 1
    Quit
  \${EndIf}
!macroend`, "!endif");

  return `${sections.join("\n\n")}\n`;
}

export function prepareNsisLicence() {
  const paths = Object.fromEntries(Object.entries(LICENCE_RESOURCES.rtf).map(([language, path]) => [language, absolute(path)]));
  writeFileSync(absolute(LICENCE_RESOURCES.nsisInclude), `\ufeff${nsisLicenceInclude(licenceIdentity(), paths)}`);
}
