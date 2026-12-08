/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { runExportDirectoryMarkdownCli } from "../src/cli/entry.mjs";

function formatScriptError(error) {
  return error?.stack || error?.message || String(error);
}

try {
  process.exitCode = await runExportDirectoryMarkdownCli(process.argv.slice(2));
} catch (error) {
  console.error(formatScriptError(error));
  process.exitCode = 1;
}
