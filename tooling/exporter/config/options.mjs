/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { resolve } from "node:path";
import { EXPORT_OUTPUT_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import languageConfig from "../../messages/config/language.cjs";
import { PRODUCT_NAME } from "../../repository/config/manifest.mjs";

export { PROJECT_ROOT };

export const OUTPUT_ROOT = resolve(PROJECT_ROOT, EXPORT_OUTPUT_PATH);

export const EXPORT_TARGETS = Object.freeze(Object.fromEntries([
  ["root", "."],
  ["tooling", "tooling"],
  ["src", "src"]
].map(([name, directory]) => [name, Object.freeze({ name, directory, outputBaseName: `${PRODUCT_NAME}_${name}` })])));

export const DEFAULT_TARGET = "root";

export const EXPORT_FORMAT = Object.freeze({ tree: "tree", code: "code", both: "both" });
export const EXPORT_FORMATS = Object.freeze(Object.values(EXPORT_FORMAT));

export const GENERATED_EXPORT_FILE_NAMES = Object.freeze(Object.values(EXPORT_TARGETS).flatMap((target) => EXPORT_FORMATS.map((format) => `${target.outputBaseName}_${format}.md`)));

export const EXPORT_LANGUAGES = languageConfig.LANGUAGES;
export const EXPORT_EXCLUDE_KINDS = Object.freeze(["folder", "ext", "file"]);
export const DEFAULT_EXPORT_OPTIONS = Object.freeze({ format: EXPORT_FORMAT.both, language: languageConfig.DEFAULT_LANGUAGE, maxBytes: "unlimited" });

export const EXPORT_LAYOUT = Object.freeze({ targetLabelWidth: 8, minimumFenceLength: 3, treeIndentWidth: 4, treeBlankPrefix: "    ", treeBranchPrefix: "│   " });

export const EXPORT_OPTION = Object.freeze({ help: "--help", helpShort: "-h", target: "--target", exclude: "--exclude", format: "--format", output: "--output", overwrite: "--overwrite", includeHidden: "--include-hidden", failOnUnreadable: "--fail-on-unreadable", maxBytes: "--max-bytes" });

export const EXPORT_DIGEST = Object.freeze({ algorithm: "sha256", encoding: "hex" });
