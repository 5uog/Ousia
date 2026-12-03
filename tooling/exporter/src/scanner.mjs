/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { relative, resolve } from "node:path";
import { readdirSync, statSync, readFileSync } from "node:fs";
import { TextDecoder } from "node:util";
import { containsSecret } from "../../repository/src/secrets.mjs";
import { GENERATED_EXPORT_FILE_NAMES } from "../config/options.mjs";
import { normalizePath, shouldExcludeDirectory, shouldExcludeFile, shouldRenderAsBinaryFile } from "../../repository/src/file-policy.mjs";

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
      if (options.failOnUnreadable) throw error;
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
        let binary = shouldRenderAsBinaryFile(absolutePath, stat.size);
        let text = null;
        if (!binary) {
          const bytes = readFileSync(absolutePath);
          try {
            text = new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes);
          } catch {
            binary = true;
          }
          if (text !== null && containsSecret(text)) continue;
        }
        files.push(Object.freeze({ absolutePath, relativePath, sizeBytes: stat.size, binary, text }));
      } catch (error) {
        if (options.failOnUnreadable) throw error;
      }
    }
  }

  return files.sort((first, second) => first.relativePath.localeCompare(second.relativePath));
}
