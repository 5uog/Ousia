/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DECIMAL_DISPLAY } from "../../../config/ui/calculation/decimal-format";
import type { Language } from "../../../config/settings/appearance/appearance";

export function formatDecimal(value: string, language: Language): string {
  const [whole = "0", fraction] = value.replace(/^-/, "").split(".");
  const number = new Intl.NumberFormat(language).format(BigInt(whole));

  return `${value.startsWith("-") ? DECIMAL_DISPLAY.minusSign : ""}${number}${fraction === undefined ? "" : `${DECIMAL_DISPLAY.decimalSeparator}${fraction}`}`;
}
