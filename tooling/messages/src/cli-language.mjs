/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INVALID_ARGUMENT_STATUS } from "../constants/cli-status.mjs";

import messages from "./catalog.cjs";
import languageConfig from "../config/language.cjs";

const { args, language, errors } = languageConfig.parseLanguageOptions(process.argv.slice(2));
if (errors.length) {
  for (const { code, values } of errors) console.error(messages.formatExportDiagnostic(code, values, language));
  process.exit(INVALID_ARGUMENT_STATUS);
}

process.env[languageConfig.LANGUAGE_ENVIRONMENT] = language;
process.argv.splice(2, process.argv.length - 2, ...args);
