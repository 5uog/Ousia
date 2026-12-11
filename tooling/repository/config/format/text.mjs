/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const TEXT_ENCODING = Object.freeze({
  name: "utf-8",
  byteOrderMark: [239, 187, 191],
  strict: { fatal: true },
  lossless: { fatal: true, ignoreBOM: true }
});
