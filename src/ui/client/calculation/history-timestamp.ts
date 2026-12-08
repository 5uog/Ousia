/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_REGIONAL, LOCAL_TIME_ZONE } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import type { Language } from "../../../config/settings/appearance/appearance";
import { LOG_TIME_OPTIONS } from "../../../config/ui/logs";

function timeOptions(regional: RegionalValues, log: boolean): Intl.DateTimeFormatOptions {
  return regional.timeFormat === "locale" ? (log ? LOG_TIME_OPTIONS : {}) : { hour: "numeric", minute: "2-digit", second: "2-digit", hourCycle: regional.timeFormat === "h12" ? "h12" : "h23" };
}

export function formatHistoryTimestamp(timestamp: string | number, language: Language, regional: RegionalValues = DEFAULT_REGIONAL, log = false): string {
  const date = new Date(timestamp);
  const zone = regional.timeZone === LOCAL_TIME_ZONE ? {} : { timeZone: regional.timeZone };
  const time = { ...timeOptions(regional, log), ...zone };

  if (regional.dateFormat === "locale") {
    if (log) return date.toLocaleTimeString(language, time);
    if (regional.timeFormat === "locale") return date.toLocaleString(language, zone);

    return date.toLocaleString(language, { year: "numeric", month: "numeric", day: "numeric", ...time });
  }

  const parts = new Intl.DateTimeFormat(language, { year: "numeric", month: "2-digit", day: "2-digit", ...zone }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const separator = regional.dateFormat === "iso" ? "-" : "/";
  return `${[values.year, values.month, values.day].join(separator)} ${date.toLocaleTimeString(language, time)}`;
}
