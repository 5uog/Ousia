/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isRecord } from "../../shared/validation";

export const THEME_COLOR_ROLES = ["accent", "background", "panel", "sidebar", "text-primary", "text-secondary", "border", "gain-positive", "gain-negative", "gain-neutral", "badge-background", "badge-foreground"] as const;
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

export const RGB_FORMAT = Object.freeze({ channels: 3, radix: 16, channelLength: 2, channelMax: 255 });

const SRGB = Object.freeze({ breakpoint: 0.04045, linearDivisor: 12.92, offset: 0.055, scale: 1.055, exponent: 2.4, red: 0.2126, green: 0.7152, blue: 0.0722, luminanceOffset: 0.05 });
export const THEME_CONTRAST = Object.freeze({ text: 4.5, focus: 3 });

function luminance(color: string): number {
  const channels = color.slice(1).match(/../gu)?.map((channel) => Number.parseInt(channel, RGB_FORMAT.radix) / RGB_FORMAT.channelMax);
  if (!channels || channels.length !== RGB_FORMAT.channels) return NaN;
  const linear = (channel: number) => channel <= SRGB.breakpoint ? channel / SRGB.linearDivisor : ((channel + SRGB.offset) / SRGB.scale) ** SRGB.exponent;
  const [red, green, blue] = channels;
  return linear(red!) * SRGB.red + linear(green!) * SRGB.green + linear(blue!) * SRGB.blue;
}

export function themeContrast(first: string, second: string): number {
  const left = luminance(first);
  const right = luminance(second);
  return (Math.max(left, right) + SRGB.luminanceOffset) / (Math.min(left, right) + SRGB.luminanceOffset);
}
