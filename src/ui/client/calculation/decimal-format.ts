/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { DECIMAL_DISPLAY } from "../../../config/ui/calculation/decimal-format";
import type { Language } from "../../../config/settings/appearance/appearance";

export function formatDecimal(value: string, language: Language, regional: RegionalValues = DEFAULT_REGIONAL): string {
  const [whole = "0", fraction] = value.replace(/^-/, "").split(".");
  const grouped = new Intl.NumberFormat(language, { useGrouping: regional.grouping !== "none" }).format(BigInt(whole));
  const number = regional.grouping === "space" ? grouped.replaceAll(DECIMAL_DISPLAY.groupSeparator, DECIMAL_DISPLAY.spaceSeparator) : grouped;

  return `${value.startsWith("-") ? DECIMAL_DISPLAY.minusSign : ""}${number}${fraction === undefined ? "" : `${DECIMAL_DISPLAY.decimalSeparator}${fraction}`}`;
}
