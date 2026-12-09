/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";

export function nsisLicenceInclude(identity, paths) {
  const quote = (value) => `"${value.replace(/\$/gu, "$$$$").replace(/"/gu, '$\\"')}"`;
  const { registryKey, registryValue } = LICENCE_RESOURCES.receipt;
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  const enToken = quote(installerReceipt(identity, "en"));
  const jaToken = quote(installerReceipt(identity, "ja"));
  const key = quote(registryKey);
  const value = quote(registryValue);
  const pages = [
    ["en", "English", 1033],
    ["ja", "Japanese", 1041]
  ];
  const lines = ["!ifndef BUILD_UNINSTALLER", "Var OusiaLicenceAccepted", "Var OusiaLicenceLanguage", "!macro customWelcomePage", "Function OusiaLicenceRead", "  Push $R0", '  StrCpy $OusiaLicenceAccepted "0"', `  SetRegView ${LICENCE_RESOURCES.receipt.registryView}`, `  ReadRegStr $R0 HKCU ${key} ${value}`, `  \${If} $R0 == ${enToken}`, `  \${OrIf} $R0 == ${jaToken}`, '    StrCpy $OusiaLicenceAccepted "1"', "  ${EndIf}", '  ${If} $OusiaLicenceAccepted != "1"', "  ${AndIf} ${UAC_IsInnerInstance}", "    !insertmacro UAC_AsUser_GetGlobalVar $OusiaLicenceAccepted", "  ${EndIf}", "  Pop $R0", "FunctionEnd", "Function OusiaLicenceChoose", "  Call OusiaLicenceRead", '  ${If} $OusiaLicenceAccepted == "1"', "    Return", "  ${EndIf}", '  Push ""', "  Push 1033", `  Push ${quote(en["ui.licence.installer.name"])}`, "  Push 1041", `  Push ${quote(ja["ui.licence.installer.name"])}`, "  Push A", `  LangDLL::LangDialog ${quote(en["ui.licence.installer.select"])} ${quote(ja["ui.licence.installer.select"])}`, "  Pop $OusiaLicenceLanguage", '  ${If} $OusiaLicenceLanguage != "1033"', '  ${AndIf} $OusiaLicenceLanguage != "1041"', "    Abort", "  ${EndIf}", "FunctionEnd"];

  for (const [language, name, lcid] of pages) {
    const labels = LICENCE_LABELS[language];
    lines.push(`Function OusiaLicence${name}Pre`, "  Call OusiaLicenceRead", '  ${If} $OusiaLicenceAccepted == "1"', `  \${OrIf} $OusiaLicenceLanguage != "${lcid}"`, "    Abort", "  ${EndIf}", "FunctionEnd", `Function OusiaLicence${name}Leave`, "  ClearErrors", `  WriteRegStr HKCU ${key} ${value} ${quote(installerReceipt(identity, language))}`, "  ${If} ${Errors}", `    MessageBox MB_ICONSTOP|MB_OK ${quote(labels["ui.licence.installer.failed"])}`, "    Abort", "  ${EndIf}", '  StrCpy $OusiaLicenceAccepted "1"', "FunctionEnd");
  }

  lines.push("  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE OusiaLicenceChoose", "  !insertmacro MUI_PAGE_WELCOME");
  for (const [language, name] of pages) {
    const labels = LICENCE_LABELS[language];
    // MUI2 derives its callback suffix from the expansion line, which is shared inside customWelcomePage.
    lines.push(`  !define MUI_PAGE_CUSTOMFUNCTION_PRE OusiaLicence${name}Pre`, `  !define MUI_PAGE_CUSTOMFUNCTION_LEAVE OusiaLicence${name}Leave`, `  !define MUI_LICENSEPAGE_TEXT_TOP ${quote(labels["ui.licence.installer.read"])}`, `  !define MUI_LICENSEPAGE_TEXT_BOTTOM ${quote(labels["ui.licence.confirm"])}`, `  !define MUI_LICENSEPAGE_BUTTON ${quote(labels["ui.licence.accept"])}`, "  !insertmacro MUI_PAGE_INIT", `  !insertmacro MUI_SET MUI_UNIQUEID OusiaLicence${name}`, `  !insertmacro MUI_PAGEDECLARATION_LICENSE ${quote(paths[language])}`);
  }

  lines.push("!macroend", "!macro customInit", "  Call OusiaLicenceRead", "  ${If} ${Silent}", '  ${AndIf} $OusiaLicenceAccepted != "1"', "    SetErrorLevel 1", "    Quit", "  ${EndIf}", "!macroend", "!endif");
  return `${lines.join("\n")}\n`;
}

export function prepareNsisLicence() {
  const paths = Object.fromEntries(Object.entries(LICENCE_RESOURCES.rtf).map(([language, path]) => [language, absolute(path)]));
  writeFileSync(absolute(LICENCE_RESOURCES.nsisInclude), `\ufeff${nsisLicenceInclude(licenceIdentity(), paths)}`);
}
