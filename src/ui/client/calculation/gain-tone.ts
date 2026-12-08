/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ZERO_GAIN_PATTERN } from "../../../config/ui/calculation/gain";

export function gainTone(value: string): "positive" | "negative" | "neutral" {
  if (ZERO_GAIN_PATTERN.test(value)) return "neutral";
  return value.startsWith("-") ? "negative" : "positive";
}
