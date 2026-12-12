/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

"use strict";

const { readFileSync } = require("node:fs");
const { resolve } = require("node:path");
const { languageEnvironment: LANGUAGE_ENVIRONMENT } = JSON.parse(readFileSync(resolve(__dirname, "../../../../src/config/app/data/terminal.json"), "utf8"));
const LANGUAGES = Object.freeze(["en", "ja"]);
const DEFAULT_LANGUAGE = "en";

module.exports = { LANGUAGES, DEFAULT_LANGUAGE, LANGUAGE_ENVIRONMENT };
