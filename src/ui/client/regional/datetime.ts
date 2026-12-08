/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { CALENDAR_DATE_OPTIONS, LOCALIZED_DATE_OPTIONS, CLOCK_OPTIONS, DATE_SEPARATORS, CLOCK_CYCLES } from "../../../config/ui/regional/datetime";
import { translate } from "../../../config/shared/messages/catalog";
import { DEFAULT_REGIONAL, LOCAL_TIME_ZONE } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import type { Language } from "../../../config/settings/appearance/appearance";
import { LOG_TIME_OPTIONS } from "../../../config/ui/logs";

function timeOptions(regional: RegionalValues, log: boolean): Intl.DateTimeFormatOptions {
  if (regional.timeFormat === "locale") return log ? LOG_TIME_OPTIONS : {};

  return { ...CLOCK_OPTIONS, hourCycle: regional.timeFormat === "h12" ? CLOCK_CYCLES.h12 : CLOCK_CYCLES.h24 };
}

export function formatTimestamp(timestamp: string | number, language: Language, regional: RegionalValues = DEFAULT_REGIONAL, log = false): string {
  const date = new Date(timestamp);
  if (!Number.isFinite(date.getTime())) return translate(language, { id: "ui.jobs.unavailable_value" });

  const zone = regional.timeZone === LOCAL_TIME_ZONE ? {} : { timeZone: regional.timeZone };
  const time = { ...timeOptions(regional, log), ...zone };

  if (regional.dateFormat === "locale") {
    if (log) return date.toLocaleTimeString(language, time);
    if (regional.timeFormat === "locale") return date.toLocaleString(language, zone);

    return date.toLocaleString(language, { ...LOCALIZED_DATE_OPTIONS, ...time });
  }

  const parts = new Intl.DateTimeFormat(language, { ...CALENDAR_DATE_OPTIONS, ...zone }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const separator = regional.dateFormat === "iso" ? DATE_SEPARATORS.iso : DATE_SEPARATORS.slash;
  return `${[values.year, values.month, values.day].join(separator)} ${date.toLocaleTimeString(language, time)}`;
}
