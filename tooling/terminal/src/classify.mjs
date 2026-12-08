/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TERMINAL_OUTPUT } from "../config/presentation.mjs";
import messages from "../../messages/src/catalog.cjs";
import languageConfig from "../../messages/config/language.cjs";

/** @type {Array<[string, string[]]>} */
const prefixes = Object.entries(TERMINAL_OUTPUT.catalogueStatus).map(([status, ids]) => [status, ids.flatMap((id) => languageConfig.LANGUAGES.map((language) => messages.forLanguage(language).LOG_TEXT[id][0]))]);

/** @param {string} text */
export function classifyCatalogueLine(text) {
  const line = text.trimStart();

  for (const [status, labels] of prefixes) {
    if (labels.some((label) => label && line.startsWith(label))) return status;
  }

  return null;
}

/** @param {string} text @param {boolean} diagnostic */
export function classifyExternalLine(text, diagnostic) {
  const line = text.trimStart();
  for (const [status, pattern] of Object.entries(TERMINAL_OUTPUT.externalStatus)) {
    if (pattern.test(line)) return status;
  }

  return diagnostic ? "failure" : null;
}
