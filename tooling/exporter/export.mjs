/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { statSync } from "node:fs";
import { resolve } from "node:path";
import { EXPORT_TARGETS, PROJECT_ROOT } from "./config/options.mjs";
import { renderDirectoryMarkdown } from "./rendering/renderer.mjs";
import { defaultOutputPath, writeExportOutput } from "./rendering/writer.mjs";
import { scanExportFiles } from "./input/scanner.mjs";
import messages from "../shared/messages/catalog.cjs";

const { formatExportDiagnostic } = messages;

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
