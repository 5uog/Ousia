/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_TARGET, DEFAULT_EXPORT_OPTIONS, EXPORT_TARGETS, EXPORT_LANGUAGES } from "../config/options.mjs";
import { EXPORT_FORMATS, EXPORT_OPTION } from "../constants/cli.mjs";
import languageConfig from "../../shared/messages/language.cjs";
import { parseExcludeRules } from "./exclusions.mjs";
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
  const locale = languageConfig.parseLanguageOptions(argv);
  argv = locale.args;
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
    language: locale.language,
    errors: [...locale.errors]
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

    if (arg === EXPORT_OPTION.help || arg === EXPORT_OPTION.helpShort) {
      parsed.help = true;
      continue;
    }

    if (arg === EXPORT_OPTION.target || arg.startsWith(`${EXPORT_OPTION.target}=`)) {
      const result = readInlineOrNextValue(argv, index, EXPORT_OPTION.target, parsed);
      setTarget(result.value, EXPORT_OPTION.target);
      index = result.nextIndex;
      continue;
    }

    if (arg === EXPORT_OPTION.exclude || arg.startsWith(`${EXPORT_OPTION.exclude}=`)) {
      const result = readInlineOrNextValue(argv, index, EXPORT_OPTION.exclude, parsed);
      if (result.value) parsed.exclude.push(result.value);
      index = result.nextIndex;
      continue;
    }

    if (arg === EXPORT_OPTION.format || arg.startsWith(`${EXPORT_OPTION.format}=`)) {
      const result = readInlineOrNextValue(argv, index, EXPORT_OPTION.format, parsed);
      parsed.format = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg === EXPORT_OPTION.output || arg.startsWith(`${EXPORT_OPTION.output}=`)) {
      const result = readInlineOrNextValue(argv, index, EXPORT_OPTION.output, parsed);
      parsed.output = result.value;
      index = result.nextIndex;
      continue;
    }

    if (arg === EXPORT_OPTION.overwrite) {
      parsed.overwrite = true;
      continue;
    }

    if (arg === EXPORT_OPTION.includeHidden) {
      parsed.includeHidden = true;
      continue;
    }

    if (arg === EXPORT_OPTION.failOnUnreadable) {
      parsed.failOnUnreadable = true;
      continue;
    }

    if (arg === EXPORT_OPTION.maxBytes || arg.startsWith(`${EXPORT_OPTION.maxBytes}=`)) {
      const result = readInlineOrNextValue(argv, index, EXPORT_OPTION.maxBytes, parsed);
      parsed.maxBytes = result.value;
      index = result.nextIndex;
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
