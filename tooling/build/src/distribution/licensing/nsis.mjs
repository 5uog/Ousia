/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES, LICENCE_TEMPLATES } from "../../../config/licensing.mjs";
import { NSIS_LICENCE_LANGUAGES } from "../../../config/nsis.mjs";
import { absolute } from "../../../../repository/src/filesystem/paths.mjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";
import { licenceTemplate } from "./template.mjs";

const quote = (value) => `"${value.replace(/\$/gu, "$$$$").replace(/"/gu, "$\\\"")}"`;

export function nsisLicenceInclude(identity, paths) {
  const { registryKey, registryValue, registryView } = LICENCE_RESOURCES.receipt;
  /** @type {Record<string, string | number>} */
  const values = { registryKey: quote(registryKey), registryValue: quote(registryValue), registryView };

  for (const [language, definition] of Object.entries(NSIS_LICENCE_LANGUAGES)) {
    const labels = LICENCE_LABELS[language];
    values[`${language}.name`] = definition.name;
    values[`${language}.lcid`] = definition.lcid;
    values[`${language}.path`] = quote(paths[language]);
    values[`${language}.token`] = quote(installerReceipt(identity, language));
    values[`${language}.label`] = quote(labels["ui.licence.installer.name"]);
    values[`${language}.select`] = quote(labels["ui.licence.installer.select"]);
    values[`${language}.failed`] = quote(labels["ui.licence.installer.failed"]);
    values[`${language}.read`] = quote(labels["ui.licence.installer.read"]);
    values[`${language}.confirm`] = quote(labels["ui.licence.confirm"]);
    values[`${language}.accept`] = quote(labels["ui.licence.accept"]);
  }

  return licenceTemplate(LICENCE_TEMPLATES.nsis, values);
}

export function prepareNsisLicence() {
  const paths = Object.fromEntries(Object.entries(LICENCE_RESOURCES.rtf).map(([language, path]) => [language, absolute(path)]));
  writeFileSync(absolute(LICENCE_RESOURCES.nsisInclude), `\ufeff${nsisLicenceInclude(licenceIdentity(), paths)}`);
}
