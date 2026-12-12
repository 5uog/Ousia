/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export function scaledInteger(value: string, scale: number): bigint {
  const [whole = "0", fraction = ""] = value.split(".");
  const magnitude = BigInt(whole.replace(/^-/, "") + fraction.padEnd(scale, "0"));
  return value.startsWith("-") ? -magnitude : magnitude;
}
