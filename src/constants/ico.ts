/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const ICO_FORMAT = Object.freeze({
  extension: ".ico",
  header: [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  lengthOffset: 14,
  imageOffset: 18
});

export const WINDOWS_SHORTCUT_EXTENSION = ".lnk";
