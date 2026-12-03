/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_TARGET, DEFAULT_EXPORT_OPTIONS, EXPORT_TARGETS, EXPORT_FORMATS, EXPORT_LANGUAGES, EXPORT_EXCLUDE_KINDS } from "../config/options.mjs";
import { exportIssue } from "./help.mjs";

function readOptionValue(argv, index, optionName, parsed) {
  const value = argv[index + 1];

  if (!value || value === "--") {
    parsed.errors.push(exportIssue("missingValue", optionName));
    return { value: "", nextIndex: index };
  }

  return { value, nextIndex: index + 1 };
}

function readInlineOrNextValue(argv, index, optionName, parsed) {
  const arg = argv[index];
  const inlinePrefix = `${optionName}=`;

  if (arg.startsWith(inlinePrefix)) {
    const value = arg.slice(inlinePrefix.length);
    if (!value) parsed.errors.push(exportIssue("missingValue", optionName));
    return { value, nextIndex: index };
  }

  return readOptionValue(argv, index, optionName, parsed);
}

export function parseExportArgs(argv = []) {
  const parsed = {
    target: DEFAULT_TARGET,
    format: DEFAULT_EXPORT_OPTIONS.format,
    output: null,
    overwrite: false,
    includeHidden: false,
    failOnUnreadable: false,
    maxBytes: DEFAULT_EXPORT_OPTIONS.maxBytes,
    exclude: [],
    help: false,
    language: DEFAULT_EXPORT_OPTIONS.language,
    errors: []
  };

  let targetWasSpecified = false;

  function setTarget(value, source) {
    if (!value) {
      parsed.errors.push(exportIssue("missingValue", source));
      return;
    }

    if (targetWasSpecified) {
      parsed.errors.push(exportIssue("duplicateTarget"));
      return;
    }

    parsed.target = value;
    targetWasSpecified = true;
  }

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];

    if (arg === "--") {
      continue;
    }

    if (arg === "--help" || arg === "-h") {
      parsed.help = true;
      continue;
    }

    if (arg === "--target" || arg.startsWith("--target=")) {
      const result = readInlineOrNextValue(argv, index, "--target", parsed);
      setTarget(result.value, "--target");
      index = result.nextIndex;
      continue;
    }

    if (arg === "--exclude" || arg.startsWith("--exclude=")) {
      const result = readInlineOrNextValue(argv, index, "--exclude", parsed);
      if (result.value) parsed.exclude.push(result.value);
      index = result.nextIndex;
      continue;
    }

    if (arg === "--format" || arg.startsWith("--format=")) {
      const result = readInlineOrNextValue(argv, index, "--format", parsed);
      parsed.format = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg === "--output" || arg.startsWith("--output=")) {
      const result = readInlineOrNextValue(argv, index, "--output", parsed);
      parsed.output = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg === "--overwrite") {
      parsed.overwrite = true;
      continue;
    }

    if (arg === "--include-hidden") {
      parsed.includeHidden = true;
      continue;
    }

    if (arg === "--fail-on-unreadable") {
      parsed.failOnUnreadable = true;
      continue;
    }

    if (arg === "--max-bytes" || arg.startsWith("--max-bytes=")) {
      const result = readInlineOrNextValue(argv, index, "--max-bytes", parsed);
      parsed.maxBytes = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg === "--lang" || arg === "--language" || arg === "--locale") {
      const result = readOptionValue(argv, index, arg, parsed);
      parsed.language = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg.startsWith("--lang=") || arg.startsWith("--language=") || arg.startsWith("--locale=")) {
      const optionName = arg.slice(0, arg.indexOf("="));
      const result = readInlineOrNextValue(argv, index, optionName, parsed);
      parsed.language = result.value;
      continue;
    }

    if (arg.startsWith("-")) {
      parsed.errors.push(exportIssue("unknownOption", arg));
      continue;
    }

    setTarget(arg, "target");
  }

  return parsed;
}

const FORMATS = new Set(EXPORT_FORMATS);
const LANGUAGES = new Set(EXPORT_LANGUAGES);
const EXCLUDE_KINDS = new Set(EXPORT_EXCLUDE_KINDS);

function normalizePathValue(value) {
  return String(value || "").trim().replace(/\\/g, "/").replace(/^\.\//u, "").replace(/\/+/g, "/").replace(/\/$/u, "");
}

function normalizeExtensionValue(value) {
  const normalized = String(value || "").trim().toLowerCase();

  if (!normalized) return "";
  return normalized.startsWith(".") ? normalized : `.${normalized}`;
}

function parseExcludeRules(rawRule, errors) {
  const raw = String(rawRule || "").trim();
  const separatorIndex = raw.indexOf(":");

  if (separatorIndex <= 0) {
    errors.push(exportIssue("excludeSyntax", raw));
    return [];
  }

  const kind = raw.slice(0, separatorIndex).trim().toLowerCase();
  const rawValue = raw.slice(separatorIndex + 1).trim();

  if (!EXCLUDE_KINDS.has(kind)) {
    errors.push(exportIssue("unknownExcludeKind", kind));
    return [];
  }

  if (!rawValue) {
    errors.push(exportIssue("emptyExcludeValue", kind));
    return [];
  }

  const rules = [];
  const seen = new Set();

  for (const rawPart of rawValue.split(",")) {
    const value = kind === "ext" ? normalizeExtensionValue(rawPart) : normalizePathValue(rawPart);

    if (!value) {
      errors.push(exportIssue("emptyExcludeValue", kind));
      continue;
    }

    const key = `${kind}:${value}`;
    if (seen.has(key)) continue;

    seen.add(key);
    rules.push(Object.freeze({ kind, value, raw: key }));
  }

  return rules;
}

export function validateExportArgs(parsed) {
  const errors = [...parsed.errors];

  if (!Object.hasOwn(EXPORT_TARGETS, parsed.target)) {
    errors.push(exportIssue("unknownTarget", parsed.target));
  }

  if (!FORMATS.has(parsed.format)) {
    errors.push(exportIssue("unknownFormat", parsed.format));
  }

  if (!LANGUAGES.has(parsed.language)) {
    errors.push(exportIssue("unsupportedLanguage", parsed.language));
  }

  if (parsed.maxBytes !== DEFAULT_EXPORT_OPTIONS.maxBytes && !/^[1-9]\d*$/u.test(String(parsed.maxBytes))) {
    errors.push(exportIssue("invalidMaxBytes", parsed.maxBytes));
  }

  const excludeRules = [];
  const seenExcludeRules = new Set();

  for (const rawRule of parsed.exclude) {
    for (const rule of parseExcludeRules(rawRule, errors)) {
      const key = `${rule.kind}:${rule.value}`;
      if (seenExcludeRules.has(key)) continue;

      seenExcludeRules.add(key);
      excludeRules.push(rule);
    }
  }

  return { ...parsed, language: LANGUAGES.has(parsed.language) ? parsed.language : DEFAULT_EXPORT_OPTIONS.language, excludeRules, errors };
}
