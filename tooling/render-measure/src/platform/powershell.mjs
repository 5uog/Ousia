/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {string} value */
export function quotePowerShell(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}

/** @param {string} executable @param {string} argumentLine */
export function elevatedProcessCommand(executable, argumentLine) {
  return `$ErrorActionPreference = 'Stop'; $process = Start-Process -FilePath ${quotePowerShell(executable)} -ArgumentList ${quotePowerShell(argumentLine)} -Verb RunAs -WindowStyle Hidden -PassThru; $process.Id`;
}
