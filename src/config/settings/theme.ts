/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { THEMES, LANGUAGES } from "./appearance";
import type { Appearance, Language, Theme } from "./appearance";
import { exactRecord, isNonnegativeInteger } from "../shared/validation";

export type AppearanceProjection = Readonly<{
  revision: number;
  language: Language;
  theme: Theme
}>;

export function resolveTheme(appearance: Appearance, systemDark: boolean): Theme {
  return appearance.theme === "system" ? (systemDark ? "dark" : "light") : appearance.theme;
}

export function isAppearanceProjection(value: unknown): value is AppearanceProjection {
  return exactRecord(value, ["revision", "language", "theme"]) && isNonnegativeInteger(value.revision) && LANGUAGES.some((language) => language === value.language) && THEMES.some((theme) => theme === value.theme);
}
