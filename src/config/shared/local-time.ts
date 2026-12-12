/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { MINUTES_PER_HOUR } from "../../constants/units";
const LOCAL_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;

export function isLocalTime(value: unknown): value is string {
  return typeof value === "string" && LOCAL_TIME_PATTERN.test(value);
}

function minutes(time: string): number {
  const [hour, minute] = time.split(":");
  return Number(hour) * MINUTES_PER_HOUR + Number(minute);
}

export function isLocalTimeWithin(start: string, end: string, now: Date): boolean {
  const current = now.getHours() * MINUTES_PER_HOUR + now.getMinutes();
  const first = minutes(start);
  const last = minutes(end);

  return first < last ? current >= first && current < last : current >= first || current < last;
}
