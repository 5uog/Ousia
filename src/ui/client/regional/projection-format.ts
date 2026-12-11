/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { translate } from "../../../config/shared/messages/catalog";
import type { Language } from "../../../config/settings/appearance/appearance";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import { formatDecimal } from "./decimal-format";
import { formatMoney } from "./money-format";

export function formatMonthDuration(months: number, language: Language, regional: RegionalValues) {
  const value = formatDecimal(String(months), language, regional);
  return translate(language, {
    id: months === 1 ? "ui.jobs.month_duration.one" : "ui.jobs.month_duration.other",
    params: { value }
  });
}

export function formatMonthlyContribution(value: string, currency: string, language: Language, regional: RegionalValues) {
  return translate(language, { id: "ui.jobs.monthly_contribution", params: formatMoney(value, currency, language, regional) });
}
