/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { BUILD_PATHS } from "../../../config/paths.mjs";
import { readJson } from "../../../../repository/src/metadata/manifest.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";

const quote = (value) => `'${value.replace(/'/gu, "'\\''")}'`;

export function appImageLicenceScript(identity, dialogDirectory = "/usr/bin") {
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  const { receipt, documents } = LICENCE_RESOURCES;
  const { userDataDirectory } = readJson(BUILD_PATHS.identity);
  const select = quote(`${en["ui.licence.installer.select"]} / ${ja["ui.licence.installer.select"]}`);
  const enName = quote(en["ui.licence.installer.name"]);
  const jaName = quote(ja["ui.licence.installer.name"]);
  const enToken = quote(installerReceipt(identity, "en"));
  const jaToken = quote(installerReceipt(identity, "ja"));
  const lines = [`OUSIA_DIALOGS=${quote(dialogDirectory)}`, `OUSIA_RECEIPT_DIR="\${XDG_CONFIG_HOME:-$HOME/.config}/"${quote(userDataDirectory)}`, `OUSIA_RECEIPT="$OUSIA_RECEIPT_DIR/"${quote(receipt.file)}`, ...Object.entries(documents).map(([language, file]) => `OUSIA_DOC_${language.toUpperCase()}="$APPDIR/resources/"${quote(file)}`), `printf '%s  %s\\n' ${quote(identity.digests.en)} "$OUSIA_DOC_EN" ${quote(identity.digests.ja)} "$OUSIA_DOC_JA" | sha256sum --check --status || exit 1`, 'OUSIA_ACCEPTED=""', 'if [ -f "$OUSIA_RECEIPT" ]; then OUSIA_ACCEPTED="$(cat "$OUSIA_RECEIPT")"; fi', `if [ "$OUSIA_ACCEPTED" != ${enToken} ] && [ "$OUSIA_ACCEPTED" != ${jaToken} ]; then`, '  if [ -x "$OUSIA_DIALOGS/zenity" ]; then OUSIA_TOOL=zenity', '  elif [ -x "$OUSIA_DIALOGS/kdialog" ]; then OUSIA_TOOL=kdialog', '  elif [ -x "$OUSIA_DIALOGS/Xdialog" ]; then OUSIA_TOOL=Xdialog', `  else printf '%s\\n' ${quote(en["ui.licence.installer.required"])} ${quote(ja["ui.licence.installer.required"])} >&2; exit 1`, '  fi', '  while true; do', '    case "$OUSIA_TOOL" in', `      zenity) OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/zenity" --list --title=${select} --text=${select} --hide-column=1 --print-column=1 --column=ID --column=Language en ${enName} ja ${jaName}) || exit 1 ;;`, `      kdialog) OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --menu ${select} en ${enName} ja ${jaName}) || exit 1 ;;`, `      Xdialog) OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/Xdialog" --stdout --menubox ${select} 15 65 2 en ${enName} ja ${jaName}) || exit 1 ;;`, '    esac', '    case "$OUSIA_LANGUAGE" in'];
  for (const [language, labels] of Object.entries(LICENCE_LABELS)) {
    lines.push(`      ${language}) OUSIA_DOCUMENT="$OUSIA_DOC_${language.toUpperCase()}"; OUSIA_TOKEN=${quote(installerReceipt(identity, language))}; OUSIA_TITLE=${quote(labels["ui.licence.title"])}; OUSIA_AGREE=${quote(labels["ui.licence.accept"])}; OUSIA_BACK=${quote(labels["ui.licence.installer.back"])}; OUSIA_CONFIRM=${quote(labels["ui.licence.confirm"])} ;;`);
  }

  lines.push('      *) exit 1 ;;', '    esac', '    case "$OUSIA_TOOL" in', '      zenity) LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/zenity" --text-info --title="$OUSIA_TITLE" --filename="$OUSIA_DOCUMENT" --ok-label="$OUSIA_AGREE" --cancel-label="$OUSIA_BACK" --width=760 --height=580 && break ;;', '      kdialog) LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --title "$OUSIA_TITLE" --textbox "$OUSIA_DOCUMENT" 760 580 && LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --title "$OUSIA_TITLE" --yes-label "$OUSIA_AGREE" --no-label "$OUSIA_BACK" --yesno "$OUSIA_CONFIRM" && break ;;', '      Xdialog) LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/Xdialog" --title "$OUSIA_TITLE" --textbox "$OUSIA_DOCUMENT" 30 80 --ok-label "$OUSIA_AGREE" --cancel-label "$OUSIA_BACK" && break ;;', '    esac', '  done', '  (umask 077; mkdir -p "$OUSIA_RECEIPT_DIR" && OUSIA_TEMP=$(mktemp "$OUSIA_RECEIPT.XXXXXXXX") && printf "%s\\n" "$OUSIA_TOKEN" > "$OUSIA_TEMP" && mv -f -- "$OUSIA_TEMP" "$OUSIA_RECEIPT") || exit 1', 'fi');
  return `${lines.join("\n")}\n`;
}

export function bindAppImageLicence(script, identity = licenceIdentity()) {
  const anchor = 'if [ -z "$APPIMAGE_EXIT_AFTER_INSTALL" ] ; then\n  trap atexit EXIT\nfi';
  assert.equal(script.split(anchor).length, 2);
  return script.replace(anchor, `${appImageLicenceScript(identity)}\n${anchor}`);
}

export function prepareAppImageLauncher(script) {
  const result = bindAppImageLicence(script);
  writeFileSync(absolute(LICENCE_RESOURCES.appImageMarker), `${JSON.stringify(licenceIdentity())}\n`);
  return result;
}
