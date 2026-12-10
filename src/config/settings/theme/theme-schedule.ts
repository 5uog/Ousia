/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord } from "../../shared/validation";
import { isLocalTime, isLocalTimeWithin } from "../../shared/local-time";
import type { Theme } from "./theme-base";

export const THEME_CLOCK_INTERVAL = 1000;

export type ThemeSchedule = Readonly<{
  light: string;
  dark: string
}>;

export const DEFAULT_THEME_SCHEDULE: ThemeSchedule = Object.freeze({ light: "07:00", dark: "19:00" });

export function isThemeSchedule(value: unknown): value is ThemeSchedule {
  return exactRecord(value, ["light", "dark"]) && isLocalTime(value.light) && isLocalTime(value.dark) && value.light !== value.dark;
}

export function sameThemeSchedule(left: ThemeSchedule, right: ThemeSchedule): boolean {
  return left.light === right.light && left.dark === right.dark;
}

export function scheduledTheme(schedule: ThemeSchedule, now: Date): Theme {
  return isLocalTimeWithin(schedule.light, schedule.dark, now) ? "light" : "dark";
}

export function scheduleParameters(schedule: ThemeSchedule) {
  const [lightHour = "", lightMinute = ""] = schedule.light.split(":");
  const [darkHour = "", darkMinute = ""] = schedule.dark.split(":");
  return { lightHour, lightMinute, darkHour, darkMinute };
}
