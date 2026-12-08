/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

"use strict";

const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { languageEnvironment: LANGUAGE_ENVIRONMENT } = JSON.parse(readFileSync(resolve(__dirname, "../../../src/config/app/data/terminal.json"), "utf8"));
const LANGUAGES = Object.freeze(["en", "ja"]);
const DEFAULT_LANGUAGE = "en";
const LANGUAGE_OPTIONS = Object.freeze(["--lang", "--language", "--locale"]);

function currentLanguage() {
  const value = process.env[LANGUAGE_ENVIRONMENT];
  return LANGUAGES.includes(value) ? value : DEFAULT_LANGUAGE;
}

function parseLanguageOptions(argv, inherited = process.env[LANGUAGE_ENVIRONMENT]) {
  let language = inherited ?? DEFAULT_LANGUAGE;
  const args = [];
  const errors = [];

  for (let index = 0; index < argv.length; index += 1) {
    const arg = argv[index];
    if (arg === "--") {
      args.push(...argv.slice(index));
      break;
    }

    const name = LANGUAGE_OPTIONS.find((option) => arg === option || arg.startsWith(`${option}=`));
    if (!name) {
      args.push(arg);
      continue;
    }

    const inline = arg.startsWith(`${name}=`);
    const value = inline ? arg.slice(name.length + 1) : argv[index + 1];
    if (!value || (!inline && value.startsWith("-"))) {
      errors.push({
        code: "missingValue",
        values: [name]
      });
      continue;
    }

    if (!inline) index += 1;
    if (!LANGUAGES.includes(value)) errors.push({
      code: "unsupportedLanguage",
      values: [value]
    });
    else language = value;
  }

  if (!LANGUAGES.includes(language)) {
    errors.push({
      code: "unsupportedLanguage",
      values: [language]
    });
    language = DEFAULT_LANGUAGE;
  }

  return { args, language, errors };
}

module.exports = { LANGUAGES, DEFAULT_LANGUAGE, LANGUAGE_ENVIRONMENT, currentLanguage, parseLanguageOptions };
