/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @param {string} type @param {string} [value] */
export function encodeControlFrame(type, value) {
  return `${JSON.stringify({ type, value })}\n`;
}
