/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { writeFileSync } from "node:fs";
import { APPIMAGE_LICENCE, LICENCE_LABELS, LICENCE_RESOURCES, LICENCE_TEMPLATES } from "../../config/licensing.mjs";
import { BUILD_PATHS } from "../../config/paths.mjs";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { absolute } from "../../../../shared/repository/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";
import { APPIMAGE_LAUNCHER_ANCHOR } from "./constants/appimage-anchors.mjs";
import { licenceTemplate } from "./template.mjs";

const quote = (value) => `'${value.replace(/'/gu, "'\\''")}'`;

/** @param {string} dialogDirectory */
export function appImageLicenceScript(identity, dialogDirectory = APPIMAGE_LICENCE.dialogDirectory) {
  const { receipt, documents } = LICENCE_RESOURCES;
  const { userDataDirectory } = readJson(BUILD_PATHS.identity);
  const { documentDirectory, dimensions } = APPIMAGE_LICENCE;
  /** @type {Record<string, string | number>} */
  const values = {
    dialogDirectory: quote(dialogDirectory),
    userDataDirectory: quote(userDataDirectory),
    receiptFile: quote(receipt.file),
    documentDirectory,
    languageCount: Object.keys(documents).length,

    select: quote(`${LICENCE_LABELS.en["ui.licence.installer.select"]} / ${LICENCE_LABELS.ja["ui.licence.installer.select"]}`),
    languageLabel: quote(LICENCE_LABELS.en["ui.settings.section.general.language"])
  };

  for (const [group, settings] of Object.entries(dimensions)) {
    for (const [name, value] of Object.entries(settings)) values[`${group}.${name}`] = value;
  }

  for (const [language, file] of Object.entries(documents)) {
    const labels = LICENCE_LABELS[language];
    values[`${language}.file`] = quote(file);
    values[`${language}.digest`] = quote(identity.digests[language]);
    values[`${language}.token`] = quote(installerReceipt(identity, language));
    values[`${language}.name`] = quote(labels["ui.licence.installer.name"]);
    values[`${language}.required`] = quote(labels["ui.licence.installer.required"]);
    values[`${language}.title`] = quote(labels["ui.licence.title"]);
    values[`${language}.accept`] = quote(labels["ui.licence.accept"]);
    values[`${language}.back`] = quote(labels["ui.licence.installer.back"]);
    values[`${language}.confirm`] = quote(labels["ui.licence.confirm"]);
  }

  return licenceTemplate(LICENCE_TEMPLATES.appImage, values);
}

export function bindAppImageLicence(script, identity = licenceIdentity()) {
  const launcherAnchor = APPIMAGE_LAUNCHER_ANCHOR;
  assert.equal(script.split(launcherAnchor).length, 2);

  return script.replace(launcherAnchor, () => `${appImageLicenceScript(identity)}\n${launcherAnchor}`);
}

export function prepareAppImageLauncher(script) {
  const result = bindAppImageLicence(script);
  writeFileSync(absolute(LICENCE_RESOURCES.appImageMarker), `${JSON.stringify(licenceIdentity())}\n`);
  return result;
}
