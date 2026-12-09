/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { APPIMAGE_LICENCE, LICENCE_LABELS, LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { BUILD_PATHS } from "../../../config/paths.mjs";
import { readJson } from "../../../../repository/src/metadata/manifest.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";

const quote = (value) => `'${value.replace(/'/gu, "'\\''")}'`;

/** @param {string} dialogDirectory */
export function appImageLicenceScript(identity, dialogDirectory = APPIMAGE_LICENCE.dialogDirectory) {
  const { receipt, documents } = LICENCE_RESOURCES;
  const { userDataDirectory } = readJson(BUILD_PATHS.identity);
  const { documentDirectory, dimensions } = APPIMAGE_LICENCE;
  const { graphical, text, menu } = dimensions;
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  const select = quote(`${en["ui.licence.installer.select"]} / ${ja["ui.licence.installer.select"]}`);
  const languages = Object.keys(documents);
  const choices = languages.map((language) => `${language} ${quote(LICENCE_LABELS[language]["ui.licence.installer.name"])}`).join(" ");
  const paths = Object.entries(documents).map(([language, file]) => `OUSIA_DOC_${language.toUpperCase()}="$APPDIR/${documentDirectory}/"${quote(file)}`).join("\n");
  const checksums = languages.map((language) => `${quote(identity.digests[language])} "$OUSIA_DOC_${language.toUpperCase()}"`).join(" ");
  const required = languages.map((language) => quote(LICENCE_LABELS[language]["ui.licence.installer.required"])).join(" ");
  const unaccepted = languages.map((language) => `[ "$OUSIA_ACCEPTED" != ${quote(installerReceipt(identity, language))} ]`).join(" && ");

  const presentations = languages.map((language) => {
    const labels = LICENCE_LABELS[language];
    return `      ${language})
        OUSIA_DOCUMENT="$OUSIA_DOC_${language.toUpperCase()}"
        OUSIA_TOKEN=${quote(installerReceipt(identity, language))}
        OUSIA_TITLE=${quote(labels["ui.licence.title"])}
        OUSIA_AGREE=${quote(labels["ui.licence.accept"])}
        OUSIA_BACK=${quote(labels["ui.licence.installer.back"])}
        OUSIA_CONFIRM=${quote(labels["ui.licence.confirm"])}
        ;;`;
  }).join("\n");

  return `OUSIA_DIALOGS=${quote(dialogDirectory)}
OUSIA_RECEIPT_DIR="\${XDG_CONFIG_HOME:-$HOME/.config}/"${quote(userDataDirectory)}
OUSIA_RECEIPT="$OUSIA_RECEIPT_DIR/"${quote(receipt.file)}
${paths}

printf '%s  %s\\n' ${checksums} | sha256sum --check --status || exit 1
OUSIA_ACCEPTED=""
if [ -f "$OUSIA_RECEIPT" ]; then
  OUSIA_ACCEPTED="$(cat "$OUSIA_RECEIPT")"
fi

if ${unaccepted}; then
  if [ -x "$OUSIA_DIALOGS/zenity" ]; then
    OUSIA_TOOL=zenity
  elif [ -x "$OUSIA_DIALOGS/kdialog" ]; then
    OUSIA_TOOL=kdialog
  elif [ -x "$OUSIA_DIALOGS/Xdialog" ]; then
    OUSIA_TOOL=Xdialog
  else
    printf '%s\\n' ${required} >&2
    exit 1
  fi

  while true; do
    case "$OUSIA_TOOL" in
      zenity)
        OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/zenity" --list --title=${select} --text=${select} --hide-column=1 --print-column=1 --column=ID --column=${quote(en["ui.settings.section.general.language"])} ${choices}) || exit 1
        ;;
      kdialog)
        OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --menu ${select} ${choices}) || exit 1
        ;;
      Xdialog)
        OUSIA_LANGUAGE=$(LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/Xdialog" --stdout --menubox ${select} ${menu.rows} ${menu.columns} ${languages.length} ${choices}) || exit 1
        ;;
    esac

    case "$OUSIA_LANGUAGE" in
${presentations}
      *) exit 1 ;;
    esac

    case "$OUSIA_TOOL" in
      zenity)
        LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/zenity" --text-info --title="$OUSIA_TITLE" --filename="$OUSIA_DOCUMENT" --ok-label="$OUSIA_AGREE" --cancel-label="$OUSIA_BACK" --width=${graphical.width} --height=${graphical.height} && break
        ;;
      kdialog)
        LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --title "$OUSIA_TITLE" --textbox "$OUSIA_DOCUMENT" ${graphical.width} ${graphical.height} &&
          LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/kdialog" --title "$OUSIA_TITLE" --yes-label "$OUSIA_AGREE" --no-label "$OUSIA_BACK" --yesno "$OUSIA_CONFIRM" && break
        ;;
      Xdialog)
        LD_LIBRARY_PATH="" "$OUSIA_DIALOGS/Xdialog" --title "$OUSIA_TITLE" --textbox "$OUSIA_DOCUMENT" ${text.rows} ${text.columns} --ok-label "$OUSIA_AGREE" --cancel-label "$OUSIA_BACK" && break
        ;;
    esac
  done

  (
    umask 077
    mkdir -p "$OUSIA_RECEIPT_DIR" &&
      OUSIA_TEMP=$(mktemp "$OUSIA_RECEIPT.XXXXXXXX") &&
      printf "%s\\n" "$OUSIA_TOKEN" > "$OUSIA_TEMP" &&
      mv -f -- "$OUSIA_TEMP" "$OUSIA_RECEIPT"
  ) || exit 1
fi
`;
}

export function bindAppImageLicence(script, identity = licenceIdentity()) {
  const { launcherAnchor } = APPIMAGE_LICENCE;
  assert.equal(script.split(launcherAnchor).length, 2);

  return script.replace(launcherAnchor, () => `${appImageLicenceScript(identity)}\n${launcherAnchor}`);
}

export function prepareAppImageLauncher(script) {
  const result = bindAppImageLicence(script);
  writeFileSync(absolute(LICENCE_RESOURCES.appImageMarker), `${JSON.stringify(licenceIdentity())}\n`);
  return result;
}
