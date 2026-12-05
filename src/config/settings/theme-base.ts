/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const THEMES = ["dark", "light"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_MODES = [...THEMES, "system", "scheduled", "custom"] as const;
export type ThemeMode = (typeof THEME_MODES)[number];
