/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TERMINAL_OUTPUT } from "../config/presentation.mjs";
import messages from "../../messages/src/catalog.cjs";
import languageConfig from "../../messages/config/language.cjs";

/** @type {Array<[string, string[][]]>} */
const cataloguePatterns = Object.entries(TERMINAL_OUTPUT.catalogueStatus).map(([status, ids]) => [status, ids.flatMap((id) => languageConfig.LANGUAGES.map((language) => messages.forLanguage(language).LOG_TEXT[id]))]);
const errorPatterns = languageConfig.LANGUAGES.flatMap((language) => Object.values(messages.forLanguage(language).ERROR_TEXT));

/** @param {string} line @param {readonly string[]} fragments */
function matchesMessage(line, fragments) {
  const prefix = fragments[0];
  if (fragments.length === 1) return Boolean(prefix) && line === prefix;

  const suffix = fragments.at(-1);
  return Boolean(prefix || suffix) && line.startsWith(prefix) && line.endsWith(suffix);
}

/** @param {string} text */
export function classifyCatalogueLine(text) {
  const line = text.trimStart();

  for (const [status, patterns] of cataloguePatterns) {
    if (patterns.some((fragments) => matchesMessage(line, fragments))) return status;
  }

  return null;
}

/** @param {string} text @param {boolean} diagnostic */
export function classifyExternalLine(text, diagnostic) {
  const line = text.trimStart();

  for (const [status, pattern] of Object.entries(TERMINAL_OUTPUT.externalStatus)) {
    if (pattern.test(line)) return status;
  }

  // Stderr is also used for progress and informational messages by native tools.
  if (diagnostic && errorPatterns.some((fragments) => matchesMessage(line, fragments))) return "failure";
  return null;
}
