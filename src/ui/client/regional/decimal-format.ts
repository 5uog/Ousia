/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { translate } from "../../../config/shared/messages/catalog";
import { DECIMAL_RADIX } from "../../../constants/decimal";
import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { DECIMAL_DISPLAY, DISPLAY_DECIMAL_PATTERN, FINITE_EXPONENT, SCIENTIFIC_DISPLAY } from "../../../config/ui/regional/decimal-format";
import type { Language } from "../../../config/settings/appearance/appearance";

type DecimalParts = Readonly<{
  negative: boolean;
  whole: string;
  fraction: string
}>;

function decimalParts(value: string | null, shift: number): DecimalParts | null {
  if (value === null) return null;

  const match = DISPLAY_DECIMAL_PATTERN.exec(value);
  if (!match) return null;

  const whole = match[2]!;
  const fraction = match[3] ?? "";
  const exponent = Number(match[4] ?? 0);
  if (!Number.isSafeInteger(exponent) || exponent < FINITE_EXPONENT.minimum || exponent > FINITE_EXPONENT.maximum || (match[4] !== undefined && !Number.isFinite(Number(value)))) return null;

  const digits = whole + fraction;
  const boundary = whole.length + exponent - shift;
  if (boundary <= 0) return { negative: match[1] === "-", whole: "0", fraction: "0".repeat(-boundary) + digits };
  if (boundary >= digits.length) return { negative: match[1] === "-", whole: digits.padEnd(boundary, "0"), fraction: "" };

  return { negative: match[1] === "-", whole: digits.slice(0, boundary), fraction: digits.slice(boundary) };
}

function roundedMagnitude(whole: string, fraction: string, precision: number): string {
  const digits = whole + fraction;
  const removed = fraction.length - precision;
  if (removed <= 0) return digits + "0".repeat(-removed);

  const divisor = DECIMAL_RADIX ** BigInt(removed);
  const magnitude = BigInt(digits);
  const quotient = magnitude / divisor;
  const remainder = magnitude % divisor;
  const twice = remainder * 2n;
  const rounded = twice > divisor || (twice === divisor && quotient % 2n !== 0n) ? quotient + 1n : quotient;
  return rounded.toString().padStart(precision + 1, "0");
}

function scientificMagnitude(whole: string, fraction: string, mode: string): {
  mantissa: string;
  exponent: number
} | null {
  if (mode === "never") return null;

  const digits = whole + fraction;
  const first = digits.search(/[1-9]/u);
  if (first < 0) return null;

  let exponent = whole.length - first - 1;
  if (mode === "auto" && exponent >= SCIENTIFIC_DISPLAY.lowerExponent && exponent < SCIENTIFIC_DISPLAY.upperExponent) return null;

  const significant = digits.slice(first);
  const precision = SCIENTIFIC_DISPLAY.fractionDigits;
  let mantissa = roundedMagnitude(significant[0]!, significant.slice(1), precision);
  if (mantissa.length > precision + 1) {
    exponent += 1;
    mantissa = mantissa.slice(0, -1);
  }

  return { mantissa: `${mantissa[0]}${DECIMAL_DISPLAY.decimalSeparator}${mantissa.slice(1)}`, exponent };
}

function signedMagnitude(magnitude: string, negative: boolean, regional: RegionalValues): string {
  if (!negative) return regional.positiveSign === "shown" ? `${DECIMAL_DISPLAY.plusSign}${magnitude}` : magnitude;

  if (regional.negativeFormat === "parentheses") return `(${magnitude})`;
  return `${regional.negativeFormat === "triangle" ? DECIMAL_DISPLAY.negativeTriangle : DECIMAL_DISPLAY.minusSign}${magnitude}`;
}

export function formatGroupedInteger(value: bigint, language: Language, regional: RegionalValues = DEFAULT_REGIONAL): string {
  const grouped = new Intl.NumberFormat(language, { useGrouping: regional.grouping !== "none" }).format(value);
  return regional.grouping === "space" ? grouped.replaceAll(DECIMAL_DISPLAY.groupSeparator, DECIMAL_DISPLAY.spaceSeparator) : grouped;
}

export function formatDecimal(value: string | null, language: Language, regional: RegionalValues = DEFAULT_REGIONAL, precision = "source", shift = 0): string {
  const parts = decimalParts(value, shift);
  if (!parts) return translate(language, { id: "ui.jobs.unavailable_value" });

  const scientific = scientificMagnitude(parts.whole, parts.fraction, regional.scientific);
  if (scientific) return signedMagnitude(`${scientific.mantissa}${SCIENTIFIC_DISPLAY.marker}${scientific.exponent}`, parts.negative, regional);

  const places = precision === "source" ? parts.fraction.length : Number(precision);
  const digits = roundedMagnitude(parts.whole, parts.fraction, places);
  const whole = places === 0 ? digits : digits.slice(0, -places);
  const fraction = places === 0 ? undefined : digits.slice(-places);
  const number = formatGroupedInteger(BigInt(whole), language, regional);

  const magnitude = `${number}${fraction === undefined ? "" : `${DECIMAL_DISPLAY.decimalSeparator}${fraction}`}`;
  if (BigInt(digits) === 0n) {
    if (regional.zeroFormat === "dash") return DECIMAL_DISPLAY.zeroDash;
    if (regional.zeroFormat === "fixed") return DECIMAL_DISPLAY.fixedZero;
    return regional.zeroFormat === "integer" ? "0" : magnitude;
  }

  return signedMagnitude(magnitude, parts.negative, regional);
}
