/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {string} value */
export function quotePowerShell(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

/** @param {string} script @param {string[]} args */
export function encodedPowerShell(script, args) {
  return Buffer.from(`& {\n${script}\n} ${args.map(quotePowerShell).join(" ")}`, "utf16le").toString("base64");
}
