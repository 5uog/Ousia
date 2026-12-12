/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../shared/messages/cli-language.mjs";

import { runExportDirectoryMarkdownCli } from "../cli/entry.mjs";

function formatScriptError(error) {
  return error?.stack || error?.message || String(error);
}

try {
  process.exitCode = await runExportDirectoryMarkdownCli(process.argv.slice(2));
} catch (error) {
  console.error(formatScriptError(error));
  process.exitCode = 1;
}
