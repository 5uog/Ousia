/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const RUST_FORMAT = Object.freeze({ configPath: "rustfmt.toml", editorCommand: "format:rust:stdin", sourcePattern: /\.rs$/u, indentSetting: /^[ \t]*tab_spaces[ \t]*=[ \t]*([0-9]+)[ \t]*(?:#.*)?$/mu, separatorWidth: 1 });
