/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { LICENCE_RESOURCES, RTF } from "../../../config/licensing.mjs";
import { absolute, requirePath } from "../../../../repository/src/filesystem/paths.mjs";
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
  const digests = Object.fromEntries(Object.entries(LICENCE_RESOURCES.documents).map(([language, file]) => [language, createHash("sha256").update(readFileSync(requirePath(file))).digest("hex")]));
  return { revision: LICENCE_RESOURCES.revision, digests };
}

export function prepareLicenceResources() {
  const documents = Object.fromEntries(Object.entries(LICENCE_RESOURCES.documents).map(([language, file]) => {
    const text = readFileSync(requirePath(file), "utf8");
    if (!text.trim()) throw new Error(messages.errorText("tooling.licence.empty", file));

    return [language, text];
  }));
  const combined = `${documents.en}\n${documents.ja}`;

  mkdirSync(absolute(LICENCE_RESOURCES.directory), { recursive: true });
  writeFileSync(absolute(LICENCE_RESOURCES.plain), combined);
  writeFileSync(absolute(LICENCE_RESOURCES.rtf), encodeAgreementRtf(combined));
  writeFileSync(absolute(LICENCE_RESOURCES.dmg.en_US), encodeAgreementRtf(documents.en));
  writeFileSync(absolute(LICENCE_RESOURCES.dmg.ja_JP), encodeAgreementRtf(documents.ja));
}
