/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync } from "node:fs";
import { mkdir, open, rename, link, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { OUTPUT_ROOT, PROJECT_ROOT } from "../../config/options.mjs";
import { displayProjectPath } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

const { formatExportDiagnostic } = messages;

export function defaultOutputPath(target, format) {
  return resolve(OUTPUT_ROOT, `${target.outputBaseName}_${format}.md`);
}

export async function writeExportOutput(outputPath, content, options) {
  const resolved = resolve(PROJECT_ROOT, outputPath || defaultOutputPath(options.target, options.format));

  if (existsSync(resolved) && !options.overwrite) {
    throw new Error(formatExportDiagnostic("outputExists", [displayProjectPath(resolved)], options.language));
  }

  const temporary = `${resolved}.${randomUUID()}.tmp`;
  try {
    await mkdir(dirname(resolved), { recursive: true });

    try {
      const handle = await open(temporary, "wx");
      try {
        await handle.writeFile(content, "utf8");
        await handle.sync();
      } finally {
        await handle.close();
      }
      if (options.overwrite) await rename(temporary, resolved);
      else await link(temporary, resolved);
    } finally {
      await rm(temporary, { force: true });
    }
  } catch (error) {
    throw new Error(formatExportDiagnostic("tooling.export.write_failed", [displayProjectPath(resolved), error instanceof Error ? error.message : String(error)], options.language), { cause: error });
  }

  console.log(formatExportDiagnostic("exportWritten", [displayProjectPath(resolved)], options.language));
}
