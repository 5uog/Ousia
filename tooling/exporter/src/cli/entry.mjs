/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { parseExportArgs, validateExportArgs } from "./args.mjs";
import { renderExportErrors, renderExportHelp } from "./help.mjs";
import { runDirectoryMarkdownExport } from "../export.mjs";

export async function runExportDirectoryMarkdownCli(argv = []) {
  const options = validateExportArgs(parseExportArgs(argv));

  if (options.errors.length > 0) {
    console.error(renderExportErrors(options.errors, options.language));
    return 2;
  }

  if (options.help) {
    console.log(renderExportHelp(options.language));
    return 0;
  }

  return runDirectoryMarkdownExport(options);
}
