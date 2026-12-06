/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { EMPTY_THEME_COLORS, isThemeColors, sameThemeColors } from "./theme-colors";
import type { ThemeColors } from "./theme-colors";
import { THEMES } from "./theme-base";
import type { Theme } from "./theme-base";
import { exactRecord } from "../../shared/validation";

export type CustomTheme = Readonly<{
  base: Theme;
  colors: ThemeColors
}>;

export const DEFAULT_CUSTOM_THEME: CustomTheme = Object.freeze({ base: "dark", colors: EMPTY_THEME_COLORS });

export function isCustomTheme(value: unknown): value is CustomTheme {
  return exactRecord(value, ["base", "colors"]) && isThemeColors(value.colors) && THEMES.some((theme) => theme === value.base);
}

export function sameCustomTheme(left: CustomTheme, right: CustomTheme): boolean {
  return left.base === right.base && sameThemeColors(left.colors, right.colors);
}
