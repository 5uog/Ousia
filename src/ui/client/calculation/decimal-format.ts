/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { translate } from "../../../config/shared/messages/catalog";
import { DECIMAL } from "../../../config/runtime/contract";
import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { DECIMAL_DISPLAY, MONEY_DISPLAY_UNITS, SCIENTIFIC_DISPLAY, YEN_CURRENCY } from "../../../config/ui/calculation/decimal-format";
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

function scientificMagnitude(whole: string, fraction: string, mode: string): { mantissa: string; exponent: number } | null {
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

export function formatDecimal(value: string, language: Language, regional: RegionalValues = DEFAULT_REGIONAL, precision = "source", shift = 0): string {
  const [wholeDigits = "0", fractionDigits = ""] = value.replace(/^-/, "").split(".");
  const shifted = (wholeDigits + fractionDigits).padStart(fractionDigits.length + shift + 1, "0");
  const scale = fractionDigits.length + shift;
  const originalWhole = scale === 0 ? shifted : shifted.slice(0, -scale);
  const originalFraction = scale === 0 ? "" : shifted.slice(-scale);
  const scientific = scientificMagnitude(originalWhole, originalFraction, regional.scientific);
  if (scientific) return signedMagnitude(`${scientific.mantissa}${SCIENTIFIC_DISPLAY.marker}${scientific.exponent}`, value.startsWith("-"), regional);

  const places = precision === "source" ? originalFraction.length : Number(precision);
  const digits = roundedMagnitude(originalWhole, originalFraction, places);
  const whole = places === 0 ? digits : digits.slice(0, -places);
  const fraction = places === 0 ? undefined : digits.slice(-places);
  const grouped = new Intl.NumberFormat(language, { useGrouping: regional.grouping !== "none" }).format(BigInt(whole));
  const number = regional.grouping === "space" ? grouped.replaceAll(DECIMAL_DISPLAY.groupSeparator, DECIMAL_DISPLAY.spaceSeparator) : grouped;

  const magnitude = `${number}${fraction === undefined ? "" : `${DECIMAL_DISPLAY.decimalSeparator}${fraction}`}`;
  if (BigInt(digits) === 0n) {
    if (regional.zeroFormat === "dash") return DECIMAL_DISPLAY.zeroDash;
    if (regional.zeroFormat === "fixed") return DECIMAL_DISPLAY.fixedZero;
    return regional.zeroFormat === "integer" ? "0" : magnitude;
  }
  return signedMagnitude(magnitude, value.startsWith("-"), regional);
}

export function currencyLabel(currency: string, language: Language, regional: RegionalValues): string {
  if (regional.currencyFormat === "code") return currency;

  const label = regional.currencyFormat === "name" ? new Intl.DisplayNames([language], { type: "currency" }).of(currency) : new Intl.NumberFormat(language, { style: "currency", currency }).formatToParts(0).find(({ type }) => type === "currency")?.value;
  return !label || label === currency ? currency : `${label} (${currency})`;
}

export function formatMoney(value: string, currency: string, language: Language, regional: RegionalValues) {
  const whole = BigInt(value.replace(/^-/, "").split(".")[0] ?? "0");
  const unit = currency !== YEN_CURRENCY ? "base" : regional.moneyUnit === "auto" ? whole >= DECIMAL.radix ** BigInt(MONEY_DISPLAY_UNITS.millions) ? "millions" : whole >= DECIMAL.radix ** BigInt(MONEY_DISPLAY_UNITS.tenThousands) ? "tenThousands" : "base" : regional.moneyUnit;
  const shift = unit === "millions" || unit === "tenThousands" ? MONEY_DISPLAY_UNITS[unit] : 0;
  const label = currencyLabel(currency, language, regional);
  const suffix = unit === "millions" || unit === "tenThousands" ? `${translate(language, { id: `ui.regional.unit.${unit}` })} ${label}` : label;

  return { amount: formatDecimal(value, language, regional, regional.moneyPrecision, shift), unit: suffix };
}
