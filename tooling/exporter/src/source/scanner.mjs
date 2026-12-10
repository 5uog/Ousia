/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { relative, resolve } from "node:path";
import { readdirSync, statSync } from "node:fs";
import { displayProjectPath } from "../../../repository/src/filesystem/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { readExportSource } from "./reader.mjs";
import { containsSecret } from "../../../repository/src/secrets.mjs";
import { GENERATED_EXPORT_FILE_NAMES } from "../../config/options.mjs";
import { normalizePath, shouldExcludeDirectory, shouldExcludeFile } from "../../../repository/src/filesystem/file-policy.mjs";

const { formatExportDiagnostic } = messages;

export function scanExportFiles(root, targetDirectory, options) {
  const policy = { ...options, excludedFileNames: GENERATED_EXPORT_FILE_NAMES };
  const base = resolve(root, targetDirectory);
  const files = [];
  const stack = [base];

  while (stack.length > 0) {
    const current = stack.pop();
    let entries;

    try {
      entries = readdirSync(current, { withFileTypes: true });
    } catch (error) {
      if (options.failOnUnreadable) throw new Error(formatExportDiagnostic("tooling.export.read_directory", [displayProjectPath(current), error instanceof Error ? error.message : String(error)], options.language), { cause: error });
      continue;
    }

    entries.sort((first, second) => {
      if (first.isDirectory() && !second.isDirectory()) return -1;
      if (!first.isDirectory() && second.isDirectory()) return 1;
      return first.name.localeCompare(second.name);
    });

    for (const entry of entries) {
      const absolutePath = resolve(current, entry.name);
      const relativePath = normalizePath(relative(root, absolutePath));

      if (entry.isDirectory()) {
        if (!shouldExcludeDirectory(entry.name, relativePath, policy)) {
          stack.push(absolutePath);
        }

        continue;
      }

      if (!entry.isFile()) continue;
      if (absolutePath === options.excludedOutputFile) continue;
      if (shouldExcludeFile(entry.name, relativePath, policy)) continue;

      try {
        const stat = statSync(absolutePath);
        const text = readExportSource(absolutePath, stat.size);
        const binary = text === null;

        if (text !== null && containsSecret(text)) continue;

        files.push(Object.freeze({ absolutePath, relativePath, sizeBytes: stat.size, binary, text }));
      } catch (error) {
        if (options.failOnUnreadable) throw new Error(formatExportDiagnostic("tooling.export.read_file", [displayProjectPath(absolutePath), error instanceof Error ? error.message : String(error)], options.language), { cause: error });
      }
    }
  }

  return files.sort((first, second) => first.relativePath.localeCompare(second.relativePath));
}
