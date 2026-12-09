/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { posix } from "node:path";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { BUILD_PATHS } from "./paths.mjs";

const contract = readJson("src/config/app/data/licensing.json");
const directory = posix.join(BUILD_PATHS.artifacts, contract.directory);

export const LICENCE_RESOURCES = Object.freeze({
  directory,
  revision: contract.revision,
  documents: Object.fromEntries(Object.entries(contract.documents).map(([language, file]) => [language, posix.join(contract.directory, file)])),
  rtf: posix.join(directory, "agreement.rtf"),
  plain: posix.join(directory, "agreement.txt"),
  dmg: { en_US: posix.join(directory, "agreement-en.rtf"), ja_JP: posix.join(directory, "agreement-ja.rtf") },
  notices: posix.join(directory, "THIRD-PARTY-NOTICES.txt"),
  noticesDestination: posix.join(contract.directory, "THIRD-PARTY-NOTICES.txt"),
  msiHook: "./tooling/build/src/distribution/licensing/msi.mjs"
});

export const RTF = Object.freeze({ header: "{\\rtf1\\ansi\\ansicpg1252\\uc1 ", footer: "}", paragraph: "\\par\n", signedBoundary: 0x8000, codeUnitRange: 0x10000, asciiLimit: 0x7f });

export const NOTICE_FILENAME = /^(?:licen[cs]e|copying|notice|copyright)(?:[._-].*)?$/iu;
