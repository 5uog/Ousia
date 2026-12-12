/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, writeFileSync } from "node:fs";
import { LICENCE_LABELS, LICENCE_RESOURCES, LICENCE_TEMPLATES } from "../../config/licensing.mjs";
import { MSI_LICENCE_ACCEPTANCE, MSI_LICENCE_LAYOUT, MSI_LOCALIZATION } from "../../config/msi.mjs";
import { absolute, requirePath } from "../../../../shared/repository/filesystem/paths.mjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { installerReceipt, licenceIdentity } from "./documents.mjs";
import { licenceTemplate } from "./template.mjs";
import { MSI_LICENCE_UI } from "./constants/wix-anchors.mjs";

const escape = (text) => text.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");

function geometry(dimensions) {
  return Object.entries(dimensions).map(([name, value]) => `${name}="${value}"`).join(" ");
}

function dialogValues(paths, tokens, previous) {
  const { languageChoices, navigation, positions, ...layout } = MSI_LICENCE_LAYOUT;
  const en = LICENCE_LABELS.en;
  const ja = LICENCE_LABELS.ja;
  /** @type {Record<string, string>} */
  const values = {
    ...Object.fromEntries(Object.entries(layout).map(([name, dimensions]) => [name, geometry(dimensions)])),
    ...Object.fromEntries(Object.entries(positions).map(([name, X]) => [name, geometry({ X, ...navigation })])),
    ...Object.fromEntries(Object.entries(languageChoices).map(([language, dimensions]) => [`languageChoices.${language}`, geometry(dimensions)])),

    "en.select": escape(en["ui.licence.installer.select"]),
    select: escape(`${en["ui.licence.installer.select"]}\n${ja["ui.licence.installer.select"]}`),
    japanesePath: escape(paths.ja),
    previous,

    "ja.title": escape(ja["ui.licence.title"]),
    "ja.read": escape(ja["ui.licence.installer.read"]),
    "ja.accept": escape(ja["ui.licence.accept"]),
    "ja.next": escape(ja["ui.licence.installer.next"])
  };

  for (const [language, property] of Object.entries(MSI_LICENCE_ACCEPTANCE)) {
    const labels = LICENCE_LABELS[language];
    values[`${language}.property`] = property;
    values[`${language}.token`] = escape(tokens[language]);
    values[`${language}.name`] = escape(labels["ui.licence.installer.name"]);
    values[`${language}.back`] = escape(labels["ui.licence.installer.back"]);
    values[`${language}.cancel`] = escape(labels["ui.licence.installer.cancel"]);
  }

  return values;
}

export function bindMsiLicence(project, paths, identity) {
  const { insertion, welcome, back, feature, scope } = MSI_LICENCE_UI;
  for (const anchor of [insertion, welcome, back, feature, scope]) {
    if (project.indexOf(anchor) === -1 || project.indexOf(anchor) !== project.lastIndexOf(anchor)) throw new Error(messages.errorText("tooling.licence.msi_template"));
  }

  const { registryKey, registryValue } = LICENCE_RESOURCES.receipt;
  const registry = { registryKey: escape(registryKey), registryValue: escape(registryValue) };
  const tokens = Object.fromEntries(Object.keys(paths).map((language) => [language, installerReceipt(identity, language)]));
  const matches = (property) => `(${Object.values(tokens).map((token) => `${property} = "${token}"`).join(" OR ")})`;
  const previous = matches("OUSIA_LICENCE_RECEIPT");
  const accepted = matches("OUSIA_LICENCE_ACCEPTED");
  const templates = LICENCE_TEMPLATES.msi;

  const properties = licenceTemplate(templates.properties, { ...registry, englishPath: escape(paths.en), required: escape(LICENCE_LABELS.en["ui.licence.installer.required"]), previous, accepted });
  const routes = licenceTemplate(templates.dialogs, dialogValues(paths, tokens, previous));
  const receipt = licenceTemplate(templates.receipt, { ...registry, accepted, feature });
  const scopeBack = licenceTemplate(templates.scopeBack, { previous });

  let result = project.replace(insertion, () => `${properties}\n      ${insertion}`);
  result = result.replace(welcome, () => routes);
  result = result.replace(back, () => scopeBack);

  return result.replace(feature, () => receipt);
}

export function prepareMsiLicence() {
  const { file, culture, codepage, namespace } = MSI_LOCALIZATION;
  const localization = licenceTemplate(LICENCE_TEMPLATES.msi.localization, { culture, codepage, namespace });
  writeFileSync(absolute(file), localization);
}

export default async function msiProjectCreated(projectFile) {
  const project = readFileSync(projectFile, "utf8");
  const paths = Object.fromEntries(Object.entries(LICENCE_RESOURCES.rtf).map(([language, path]) => [language, requirePath(path)]));
  writeFileSync(projectFile, bindMsiLicence(project, paths, licenceIdentity()));
}
