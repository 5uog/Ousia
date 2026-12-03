/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const LANGUAGES = ["en", "ja"] as const;
export const THEMES = ["dark", "light"] as const;

export type Language = (typeof LANGUAGES)[number];
export type Theme = (typeof THEMES)[number];

export interface Appearance {
  language: Language;
  theme: Theme;
  showTaskbar: boolean;
}
