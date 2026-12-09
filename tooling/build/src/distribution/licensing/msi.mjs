/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync, writeFileSync } from "node:fs";
import { LICENCE_RESOURCES } from "../../../config/licensing.mjs";
import { MSI_LICENCE_UI } from "../../../config/msi.mjs";
import { requirePath } from "../../../../repository/src/filesystem/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";

export function bindMsiLicence(project, licence) {
  const { insertion, welcome, forward, back, licenceBack, dialogReference } = MSI_LICENCE_UI;
  for (const anchor of [insertion, welcome, back]) {
    if (project.indexOf(anchor) === -1 || project.indexOf(anchor) !== project.lastIndexOf(anchor)) throw new Error(messages.errorText("tooling.licence.msi_template"));
  }

  const escaped = licence.replace(/&/gu, "&amp;").replace(/</gu, "&lt;").replace(/>/gu, "&gt;").replace(/"/gu, "&quot;");
  const licenceVariable = `<WixVariable Id="WixUILicenseRtf" Value="${escaped}"/>`;

  return project.replace(insertion, `${licenceVariable}\n      ${insertion}`).replace(welcome, `${dialogReference}\n        ${forward}`).replace(back, licenceBack);
}

export default async function msiProjectCreated(projectFile) {
  const project = readFileSync(projectFile, "utf8");
  const licence = requirePath(LICENCE_RESOURCES.rtf);

  writeFileSync(projectFile, bindMsiLicence(project, licence));
}
