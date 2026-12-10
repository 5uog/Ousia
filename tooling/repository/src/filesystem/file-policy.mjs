/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { basename, extname } from "node:path";
import { Buffer } from "node:buffer";
import { DOCKER_PATCH_ROOT } from "../../config/paths.mjs";
import { closeSync, openSync, readSync } from "node:fs";
import { DEFAULT_BINARY_EXTENSIONS, DEFAULT_EXCLUDED_DIRECTORY_NAMES, RELOCATED_STORAGE_DIRECTORY, DEFAULT_EXCLUDED_EXTENSIONS, REPOSITORY_PATCH_EXTENSION, DEFAULT_EXCLUDED_FILE_NAMES, DEFAULT_EXCLUDED_RELATIVE_PREFIXES, BINARY_CONTENT_PROBE } from "../../config/exclusions.mjs";

export function normalizePath(value) {
  return String(value || "").replace(/\\/g, "/").replace(/^\.\//u, "").replace(/\/+/g, "/").replace(/\/$/u, "");
}

function pathMatchesNameOrRelativePath({ name, relativePath, ruleValue }) {
  const normalizedPath = normalizePath(relativePath);
  const normalizedRule = normalizePath(ruleValue);

  if (!normalizedRule.includes("/")) return name === normalizedRule;
  return normalizedPath === normalizedRule;
}

function matchesDefaultRelativePrefix(relativePath) {
  const normalized = normalizePath(relativePath);
  return DEFAULT_EXCLUDED_RELATIVE_PREFIXES.some((prefix) => normalized === prefix || normalized.startsWith(`${prefix}/`));
}

function shouldExcludeByFolderRule(entryName, relativePath, rules) {
  return rules.some((rule) => rule.kind === "folder" && pathMatchesNameOrRelativePath({ name: entryName, relativePath, ruleValue: rule.value }));
}

function shouldExcludeByFileRule(entryName, relativePath, rules) {
  return rules.some((rule) => rule.kind === "file" && pathMatchesNameOrRelativePath({ name: entryName, relativePath, ruleValue: rule.value }));
}

function shouldExcludeByExtensionRule(relativePath, rules) {
  const extension = extname(relativePath).toLowerCase();
  return rules.some((rule) => rule.kind === "ext" && extension === rule.value);
}

export function shouldExcludeDirectory(entryName, relativePath, options) {
  if (!options.includeHidden && entryName.startsWith(".")) return true;
  if (DEFAULT_EXCLUDED_DIRECTORY_NAMES.includes(entryName) || RELOCATED_STORAGE_DIRECTORY.test(entryName)) return true;
  if (matchesDefaultRelativePrefix(relativePath)) return true;

  return shouldExcludeByFolderRule(entryName, relativePath, options.excludeRules || []);
}

export function shouldExcludeFile(entryName, relativePath, options) {
  if (!options.includeHidden && entryName.startsWith(".")) return true;
  if (DEFAULT_EXCLUDED_FILE_NAMES.includes(entryName) || entryName.startsWith(".env.")) return true;
  if (options.excludedFileNames?.includes(entryName)) return true;
  const extension = extname(relativePath).toLowerCase();
  const normalized = normalizePath(relativePath);
  const repositoryPatch = extension === REPOSITORY_PATCH_EXTENSION && normalized === `${DOCKER_PATCH_ROOT}/${entryName}`;
  if (!repositoryPatch && DEFAULT_EXCLUDED_EXTENSIONS.includes(extension)) return true;
  if (matchesDefaultRelativePrefix(relativePath)) return true;

  const rules = options.excludeRules || [];
  if (shouldExcludeByFileRule(entryName, relativePath, rules)) return true;
  if (shouldExcludeByExtensionRule(relativePath, rules)) return true;

  return shouldExcludeByFileRule(basename(relativePath), relativePath, rules);
}

export function isBinaryFile(path) {
  return DEFAULT_BINARY_EXTENSIONS.includes(extname(path).toLowerCase());
}

function hasBinaryContentSignature(absolutePath, sizeBytes) {
  if (Number(sizeBytes) <= 0) return false;

  const sampleSize = Math.min(Number(sizeBytes), BINARY_CONTENT_PROBE.sampleSizeBytes);
  const buffer = Buffer.allocUnsafe(sampleSize);
  let descriptor = null;

  try {
    descriptor = openSync(absolutePath, "r");
    const bytesRead = readSync(descriptor, buffer, 0, sampleSize, 0);
    if (bytesRead <= 0) return false;

    let controlByteCount = 0;

    for (let index = 0; index < bytesRead; index += 1) {
      const byte = buffer[index];

      if (byte === 0) {
        return true;
      }

      const allowedWhitespace = BINARY_CONTENT_PROBE.permittedWhitespaceBytes.includes(byte);
      if ((byte < BINARY_CONTENT_PROBE.controlByteExclusiveLimit && !allowedWhitespace) || byte === BINARY_CONTENT_PROBE.deleteByte) {
        controlByteCount += 1;
      }
    }

    return controlByteCount / bytesRead >= BINARY_CONTENT_PROBE.maxTextControlByteRatio;
  } catch {
    return false;
  } finally {
    if (descriptor !== null) {
      try {
        closeSync(descriptor);
      } catch {
        // Ignore descriptor-close failures after the content probe has completed.
      }
    }
  }
}

export function shouldRenderAsBinaryFile(absolutePath, sizeBytes) {
  if (isBinaryFile(absolutePath)) return true;
  return hasBinaryContentSignature(absolutePath, sizeBytes);
}
