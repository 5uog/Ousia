/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CARGO_EXECUTION = Object.freeze({ command: "cargo", overrideEnvironment: "CARGO", homeEnvironment: "CARGO_HOME", homeDirectory: ".cargo", binaryDirectory: "bin", windowsExtension: ".exe", notFound: "ENOENT" });

export const RUSTFMT_EXECUTION = Object.freeze({ command: "rustfmt", overrideEnvironment: "RUSTFMT" });
