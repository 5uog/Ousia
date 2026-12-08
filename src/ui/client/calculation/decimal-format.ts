/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DECIMAL } from "../../../config/runtime/contract";
import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { DECIMAL_DISPLAY } from "../../../config/ui/calculation/decimal-format";
import type { Language } from "../../../config/settings/appearance/appearance";

function roundedMagnitude(whole: string, fraction: string, precision: number): string {
  const digits = whole + fraction;
  const removed = fraction.length - precision;
  if (removed <= 0) return digits + "0".repeat(-removed);

  const divisor = DECIMAL.radix ** BigInt(removed);
  const magnitude = BigInt(digits);
  const quotient = magnitude / divisor;
  const remainder = magnitude % divisor;
  const twice = remainder * 2n;
  const rounded = twice > divisor || (twice === divisor && quotient % 2n !== 0n) ? quotient + 1n : quotient;
  return rounded.toString().padStart(precision + 1, "0");
}

export function formatDecimal(value: string, language: Language, regional: RegionalValues = DEFAULT_REGIONAL, precision = "source"): string {
  const [originalWhole = "0", originalFraction = ""] = value.replace(/^-/, "").split(".");
  const places = precision === "source" ? originalFraction.length : Number(precision);
  const digits = roundedMagnitude(originalWhole, originalFraction, places);
  const whole = places === 0 ? digits : digits.slice(0, -places);
  const fraction = places === 0 ? undefined : digits.slice(-places);
  const grouped = new Intl.NumberFormat(language, { useGrouping: regional.grouping !== "none" }).format(BigInt(whole));
  const number = regional.grouping === "space" ? grouped.replaceAll(DECIMAL_DISPLAY.groupSeparator, DECIMAL_DISPLAY.spaceSeparator) : grouped;

  return `${value.startsWith("-") ? DECIMAL_DISPLAY.minusSign : ""}${number}${fraction === undefined ? "" : `${DECIMAL_DISPLAY.decimalSeparator}${fraction}`}`;
}
