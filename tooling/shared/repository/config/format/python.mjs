/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const PYTHON_SOURCE_PATTERN = /\.pyi?$/u;

export const PYTHON_FORMAT_OPTIONS = Object.freeze({
  "indent-width": 2,
  "line-length": 120,
  "target-version": "py311",

  format: Object.freeze({ "indent-style": "space", "quote-style": "single", "line-ending": "lf" }),
  lint: Object.freeze({ select: Object.freeze(["E4", "E7", "E9", "F"]) })
});
