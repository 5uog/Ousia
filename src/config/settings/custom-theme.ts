/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEMES } from "./theme-base";
import type { Theme } from "./theme-base";
import { exactRecord } from "../shared/validation";

export type CustomTheme = Readonly<{
  base: Theme
}>;

export const DEFAULT_CUSTOM_THEME: CustomTheme = Object.freeze({ base: "dark" });

export function isCustomTheme(value: unknown): value is CustomTheme {
  return exactRecord(value, ["base"]) && THEMES.some((theme) => theme === value.base);
}

export function sameCustomTheme(left: CustomTheme, right: CustomTheme): boolean {
  return left.base === right.base;
}
