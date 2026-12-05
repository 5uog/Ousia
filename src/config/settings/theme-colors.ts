/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isRecord } from "../shared/validation";

export const THEME_COLOR_ROLES = ["accent", "background", "panel", "sidebar"] as const;
export type ThemeColorRole = (typeof THEME_COLOR_ROLES)[number];
export type ThemeColors = Readonly<Partial<Record<ThemeColorRole, string>>>;

const HEX_COLOR = /^#[0-9a-f]{6}$/iu;
export const EMPTY_THEME_COLORS: ThemeColors = Object.freeze({});

export function isThemeColor(value: unknown): value is string {
  return typeof value === "string" && HEX_COLOR.test(value);
}

export function isThemeColors(value: unknown): value is ThemeColors {
  return isRecord(value) && Object.entries(value).every(([role, color]) => THEME_COLOR_ROLES.some((item) => item === role) && isThemeColor(color));
}

export function sameThemeColors(left: ThemeColors, right: ThemeColors): boolean {
  return THEME_COLOR_ROLES.every((role) => left[role]?.toLowerCase() === right[role]?.toLowerCase());
}

export function themeColorTarget(role: ThemeColorRole): string {
  return `theme-color-${role}`;
}

export function themeColorProperty(role: ThemeColorRole, variant: "custom" | "theme" | "theme-default"): string {
  return `--${variant}-${role}`;
}
