/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import fs from "node:fs";
import path from "node:path";
import { PROJECT_ROOT } from "../../config/paths.mjs";
import { DEFAULT_EXCLUDED_DIRECTORY_NAMES, RELOCATED_STORAGE_DIRECTORY, DEFAULT_EXCLUDED_RELATIVE_PREFIXES } from "../../config/exclusions.mjs";

export { PROJECT_ROOT };

const IGNORED_DIRECTORY_NAMES = new Set(DEFAULT_EXCLUDED_DIRECTORY_NAMES);
const IGNORED_RELATIVE_DIRECTORIES = new Set(DEFAULT_EXCLUDED_RELATIVE_PREFIXES);

export function toPosix(relativePath) {
  return relativePath.split(path.sep).join("/");
}

export function relativeToProject(filePath) {
  return toPosix(path.relative(PROJECT_ROOT, filePath));
}

function shouldSkipDirectory(directoryPath) {
  const name = path.basename(directoryPath);
  if (IGNORED_DIRECTORY_NAMES.has(name) || RELOCATED_STORAGE_DIRECTORY.test(name)) {
    return true;
  }

  return IGNORED_RELATIVE_DIRECTORIES.has(relativeToProject(directoryPath));
}

/**
 * @param {string[]} relativeRoots
 * @param {(file: string) => boolean} [predicate]
 */
export function collectFiles(relativeRoots, predicate = () => true) {
  const files = [];

  function visit(candidatePath) {
    if (!fs.existsSync(candidatePath)) {
      return;
    }

    const stat = fs.lstatSync(candidatePath);
    if (stat.isSymbolicLink()) {
      return;
    }

    if (stat.isDirectory()) {
      if (shouldSkipDirectory(candidatePath)) {
        return;
      }

      for (const entry of fs.readdirSync(candidatePath, { withFileTypes: true }).sort((left, right) => left.name.localeCompare(right.name))) {
        visit(path.join(candidatePath, entry.name));
      }

      return;
    }

    if (stat.isFile() && predicate(candidatePath)) {
      files.push(candidatePath);
    }
  }

  for (const relativeRoot of relativeRoots) {
    visit(path.resolve(PROJECT_ROOT, relativeRoot));
  }

  return files.sort((left, right) => relativeToProject(left).localeCompare(relativeToProject(right)));
}

export function readUtf8(filePath) {
  return fs.readFileSync(filePath, "utf8");
}
