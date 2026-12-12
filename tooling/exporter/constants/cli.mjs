/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const EXPORT_FORMAT = Object.freeze({ tree: "tree", code: "code", both: "both" });

export const EXPORT_FORMATS = Object.freeze(Object.values(EXPORT_FORMAT));

export const EXPORT_EXCLUDE_KINDS = Object.freeze(["folder", "ext", "file"]);

export const EXPORT_OPTION = Object.freeze({ help: "--help", helpShort: "-h", target: "--target", exclude: "--exclude", format: "--format", output: "--output", overwrite: "--overwrite", includeHidden: "--include-hidden", failOnUnreadable: "--fail-on-unreadable", maxBytes: "--max-bytes" });
