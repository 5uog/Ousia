/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const ansi = Object.freeze({ success: "\u001b[32m", failure: "\u001b[31m", warning: "\u001b[33m", reset: "\u001b[0m" });
export const plain = { output: false, diagnostic: false };
export const colored = { output: true, diagnostic: true };
