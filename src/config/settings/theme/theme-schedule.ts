/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord } from "../../shared/validation";
import type { Theme } from "./theme-base";

const MINUTES_PER_HOUR = 60;
const LOCAL_TIME_PATTERN = /^(?:[01]\d|2[0-3]):[0-5]\d$/u;
export const THEME_CLOCK_INTERVAL = 1000;

export type ThemeSchedule = Readonly<{
  light: string;
  dark: string
}>;

export const DEFAULT_THEME_SCHEDULE: ThemeSchedule = Object.freeze({ light: "07:00", dark: "19:00" });

export function isThemeSchedule(value: unknown): value is ThemeSchedule {
  return exactRecord(value, ["light", "dark"]) && typeof value.light === "string" && typeof value.dark === "string" && LOCAL_TIME_PATTERN.test(value.light) && LOCAL_TIME_PATTERN.test(value.dark) && value.light !== value.dark;
}

export function sameThemeSchedule(left: ThemeSchedule, right: ThemeSchedule): boolean {
  return left.light === right.light && left.dark === right.dark;
}

function minutes(time: string): number {
  const [hour, minute] = time.split(":");
  return Number(hour) * MINUTES_PER_HOUR + Number(minute);
}

export function scheduledTheme(schedule: ThemeSchedule, now: Date): Theme {
  const current = now.getHours() * MINUTES_PER_HOUR + now.getMinutes();
  const light = minutes(schedule.light);
  const dark = minutes(schedule.dark);

  return (light < dark ? current >= light && current < dark : current >= light || current < dark) ? "light" : "dark";
}

export function scheduleParameters(schedule: ThemeSchedule) {
  const [lightHour = "", lightMinute = ""] = schedule.light.split(":");
  const [darkHour = "", darkMinute = ""] = schedule.dark.split(":");
  return { lightHour, lightMinute, darkHour, darkMinute };
}
