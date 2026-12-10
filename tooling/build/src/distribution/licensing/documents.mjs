/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { ARTIFACT_DIGEST } from "../../../config/release.mjs";
import { LICENCE_RESOURCES, RTF } from "../../../config/licensing.mjs";
import { absolute, requirePath, displayProjectPath } from "../../../../repository/src/filesystem/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";

export function encodeAgreementRtf(text) {
  let encoded = RTF.header;

  for (let index = 0; index < text.length; index++) {
    const character = text[index];
    const unit = text.charCodeAt(index);

    if (character === "\n") encoded += RTF.paragraph;
    else if (character === "\\" || character === "{" || character === "}") encoded += `\\${character}`;
    else if (unit <= RTF.asciiLimit) encoded += character;
    else encoded += `\\u${unit >= RTF.signedBoundary ? unit - RTF.codeUnitRange : unit}?`;
  }

  return `${encoded}${RTF.footer}\n`;
}

export function licenceIdentity() {
  const digests = Object.fromEntries(Object.entries(LICENCE_RESOURCES.documents).map(([language, file]) => [language, createHash(ARTIFACT_DIGEST.algorithm).update(readFileSync(requirePath(file))).digest(ARTIFACT_DIGEST.encoding)]));
  return { revision: LICENCE_RESOURCES.revision, digests };
}

export function installerReceipt(identity, language) {
  return [identity.revision, ...Object.keys(LICENCE_RESOURCES.documents).map((item) => identity.digests[item]), language].join(LICENCE_RESOURCES.receipt.separator);
}

export function prepareLicenceResources() {
  const documents = Object.fromEntries(Object.entries(LICENCE_RESOURCES.documents).map(([language, file]) => {
    const text = readFileSync(requirePath(file), "utf8");
    if (!text.trim()) throw new Error(messages.errorText("tooling.licence.empty", displayProjectPath(file)));

    return [language, text];
  }));
  mkdirSync(absolute(LICENCE_RESOURCES.directory), { recursive: true });
  for (const [language, text] of Object.entries(documents)) writeFileSync(absolute(LICENCE_RESOURCES.rtf[language]), encodeAgreementRtf(text));
}
