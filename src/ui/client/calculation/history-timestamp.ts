/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_REGIONAL } from "../../../config/settings/regional/preferences";
import type { RegionalValues } from "../../../config/settings/regional/preferences";
import type { Language } from "../../../config/settings/appearance/appearance";

export function formatHistoryTimestamp(timestamp: string, language: Language, regional: RegionalValues = DEFAULT_REGIONAL): string {
  const date = new Date(timestamp);
  if (regional.dateFormat === "locale") return date.toLocaleString(language);

  const parts = new Intl.DateTimeFormat(language, { year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  const separator = regional.dateFormat === "iso" ? "-" : "/";
  return `${[values.year, values.month, values.day].join(separator)} ${date.toLocaleTimeString(language)}`;
}
