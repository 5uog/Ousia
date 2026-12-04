/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, statSync } from "node:fs";
import { mkdir, open, rename, link, rm } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import { dirname, resolve } from "node:path";
import { EXPORT_TARGETS, OUTPUT_ROOT, PROJECT_ROOT } from "../config/options.mjs";
import { renderDirectoryMarkdown } from "./renderer.mjs";
import { scanExportFiles } from "./scanner.mjs";
import { formatExportDiagnostic } from "./help.mjs";

export function defaultOutputPath(target, format) {
  return resolve(OUTPUT_ROOT, `${target.outputBaseName}_${format}.md`);
}

export async function writeExportOutput(outputPath, content, options) {
  const resolved = resolve(PROJECT_ROOT, outputPath || defaultOutputPath(options.target, options.format));

  if (existsSync(resolved) && !options.overwrite) {
    throw new Error(formatExportDiagnostic("outputExists", [resolved], options.language));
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
    throw new Error(formatExportDiagnostic("tooling.export.write_failed", [resolved, error instanceof Error ? error.message : String(error)], options.language), { cause: error });
  }

  console.log(formatExportDiagnostic("exportWritten", [resolved], options.language));
}

function assertTargetDirectory(target, language) {
  const targetDirectory = resolve(PROJECT_ROOT, target.directory);
  let stat;

  try {
    stat = statSync(targetDirectory);
  } catch (error) {
    throw new Error(formatExportDiagnostic("targetMissing", [target.directory], language), { cause: error });
  }

  if (!stat.isDirectory()) {
    throw new Error(formatExportDiagnostic("targetNotDirectory", [target.directory], language));
  }

  return targetDirectory;
}

export async function runDirectoryMarkdownExport(options) {
  const target = EXPORT_TARGETS[options.target];
  const targetDirectory = assertTargetDirectory(target, options.language);
  const outputPath = resolve(PROJECT_ROOT, options.output || defaultOutputPath(target, options.format));
  const files = scanExportFiles(PROJECT_ROOT, targetDirectory, { ...options, excludedOutputFile: outputPath });
  const content = renderDirectoryMarkdown({
    target,
    files,
    options: { ...options, target }
  });

  await writeExportOutput(outputPath, content, { ...options, target });

  return 0;
}
