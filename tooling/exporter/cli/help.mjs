/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EXPORT_TARGETS, DEFAULT_EXPORT_OPTIONS, EXPORT_LAYOUT } from "../config/options.mjs";
import { createRequire } from "node:module";
import { PRODUCT_NAME } from "../../shared/repository/config/manifest.mjs";

const require = createRequire(import.meta.url);
const { formatExportDiagnostic, helpMessagesFor } = require("../../shared/messages/catalog.cjs");

export { formatExportDiagnostic };

export function exportIssue(code, ...values) {
  return Object.freeze({ code, values });
}

export function exportHelpMessagesFor(language) {
  return helpMessagesFor(language, Object.keys(EXPORT_TARGETS).join("|"), PRODUCT_NAME);
}

function targetDescription(target, messages) {
  return messages.targetDescriptions[target.name];
}

function renderIndentedLines(values) {
  return values.map((value) => `  ${value}`);
}

/** @param {string} [language] */
export function renderExportHelp(language = DEFAULT_EXPORT_OPTIONS.language) {
  const messages = exportHelpMessagesFor(language);

  return [messages.title, "", messages.labels.usage, ...renderIndentedLines(messages.usage), "", messages.labels.targets, ...Object.values(EXPORT_TARGETS).map((target) => `  ${target.name.padEnd(EXPORT_LAYOUT.targetLabelWidth)} ${targetDescription(target, messages)}`), "", messages.labels.options, ...renderIndentedLines(messages.options), "", messages.labels.examples, ...renderIndentedLines(messages.examples), ""].join("\n");
}

/**
 * @param {Array<string | {code: string, values: unknown[]}>} errors
 * @param {string} [language]
 */
export function renderExportErrors(errors, language = DEFAULT_EXPORT_OPTIONS.language) {
  return [...errors.map((error) => `${formatExportDiagnostic("prefix", [], language)}${typeof error === "string" ? error : formatExportDiagnostic(error.code, error.values, language)}`), "", renderExportHelp(language)].join("\n");
}
