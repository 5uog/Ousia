/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { join } from "node:path";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { BUILD_PATHS } from "./paths.mjs";

const contract = readJson("src/config/app/data/licensing.json");
const directory = join(BUILD_PATHS.artifacts, contract.directory);

export const LICENCE_RESOURCES = Object.freeze({
  directory,
  documents: Object.fromEntries(Object.entries(contract.documents).map(([language, file]) => [language, join(contract.directory, file)])),
  rtf: join(directory, "agreement.rtf"),
  plain: join(directory, "agreement.txt"),
  dmg: { en_US: join(directory, "agreement-en.rtf"), ja_JP: join(directory, "agreement-ja.rtf") },
  msiHook: "./tooling/build/src/distribution/licensing/msi.mjs"
});

export const RTF = Object.freeze({ header: "{\\rtf1\\ansi\\ansicpg1252\\uc1 ", footer: "}", paragraph: "\\par\n", signedBoundary: 0x8000, codeUnitRange: 0x10000, asciiLimit: 0x7f });
