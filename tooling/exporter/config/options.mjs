/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EXPORT_FORMAT, EXPORT_FORMATS } from "../constants/cli.mjs";
import { resolve } from "node:path";
import { EXPORT_OUTPUT_PATH, PROJECT_ROOT } from "../../shared/repository/config/paths.mjs";
import languageConfig from "../../shared/messages/config/language.cjs";
import { PRODUCT_NAME } from "../../shared/repository/config/manifest.mjs";

export { PROJECT_ROOT };

export const OUTPUT_ROOT = resolve(PROJECT_ROOT, EXPORT_OUTPUT_PATH);

export const EXPORT_TARGETS = Object.freeze(Object.fromEntries([
  ["root", "."],
  ["tooling", "tooling"],
  ["src", "src"]
].map(([name, directory]) => [name, Object.freeze({ name, directory, outputBaseName: `${PRODUCT_NAME}_${name}` })])));

export const DEFAULT_TARGET = "root";

export const GENERATED_EXPORT_FILE_NAMES = Object.freeze(Object.values(EXPORT_TARGETS).flatMap((target) => EXPORT_FORMATS.map((format) => `${target.outputBaseName}_${format}.md`)));

export const EXPORT_LANGUAGES = languageConfig.LANGUAGES;
export const DEFAULT_EXPORT_OPTIONS = Object.freeze({ format: EXPORT_FORMAT.both, language: languageConfig.DEFAULT_LANGUAGE, maxBytes: "unlimited" });

export const EXPORT_LAYOUT = Object.freeze({ targetLabelWidth: 8, minimumFenceLength: 3, treeIndentWidth: 4, treeBlankPrefix: "    ", treeBranchPrefix: "│   " });
