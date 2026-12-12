/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { translate } from "../../../config/shared/messages/catalog";
import { DECIMAL_RADIX } from "../../../constants/decimal";
import { MONEY_DISPLAY_UNITS, YEN_CURRENCY } from "../../../config/ui/regional/money-format";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { isDecimal } from "../../../config/runtime/schemas/validation";
import { formatDecimal } from "./decimal-format";

export function currencyLabel(currency: string, language: Language, regional: RegionalValues): string {
  if (regional.currencyFormat === "code") return currency;

  const label = regional.currencyFormat === "name" ? new Intl.DisplayNames([language], { type: "currency" }).of(currency) : new Intl.NumberFormat(language, { style: "currency", currency }).formatToParts(0).find(({ type }) => type === "currency")?.value;
  return !label || label === currency ? currency : `${label} (${currency})`;
}

function moneyUnit(value: string, currency: string, requested: string): string {
  if (currency !== YEN_CURRENCY) return "base";
  if (requested !== "auto") return requested;

  const whole = BigInt(value.replace(/^-/, "").split(".")[0] ?? "0");
  if (whole >= DECIMAL_RADIX ** BigInt(MONEY_DISPLAY_UNITS.millions)) return "millions";
  return whole >= DECIMAL_RADIX ** BigInt(MONEY_DISPLAY_UNITS.tenThousands) ? "tenThousands" : "base";
}

export function formatMoney(value: string | null, currency: string, language: Language, regional: RegionalValues) {
  const valid = isDecimal(value);
  const unit = valid ? moneyUnit(value, currency, regional.moneyUnit) : "base";
  const shift = unit === "millions" || unit === "tenThousands" ? MONEY_DISPLAY_UNITS[unit] : 0;
  const label = currencyLabel(currency, language, regional);
  const suffix = unit === "millions" || unit === "tenThousands" ? `${translate(language, { id: `ui.regional.unit.${unit}` })} ${label}` : label;

  return { amount: formatDecimal(valid ? value : null, language, regional, regional.moneyPrecision, shift), unit: suffix };
}
