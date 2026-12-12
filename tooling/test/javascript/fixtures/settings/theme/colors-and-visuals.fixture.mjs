/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const colorsAndVisualsCases = {
  settingsThemeAccent: {
    includes: "accent",
    isThemeColors: () => ({ accent: "#123abc" }),
    invalidCases: () => ["red", "url(https://invalid)", "#123", "#123456; color: red"],
    isThemeColorsUnsupported: () => ({ unsupported: "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    customTheme: () => ({
      base: /** @type {const} */ ("dark"),
      colors: { accent: "#123abc" }
    }),
    at: -1,
    expectedId: /** @type {const} */ ("log.appearance.color.saved"),
    backgroundImage: null,
    highContrast: false,
    colors: () => ({}),
    expectedIdLogAppearanceColorApplied: /** @type {const} */ ("log.appearance.color.applied"),
    expectedIdLogAppearanceColorResetSaved: /** @type {const} */ ("log.appearance.color.reset.saved"),
    expectedIdLogAppearanceColorResetApplied: /** @type {const} */ ("log.appearance.color.reset.applied"),
    joinSecond: "theme-settings.sqlite3",
    themeDark: /** @type {const} */ ("dark")
  },

  settingsThemeBackground: {
    colors: () => ({ "background": "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemePanel: {
    colors: () => ({ "panel": "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeSidebar: {
    colors: () => ({ "sidebar": "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeTextPrimary: {
    themeContrast: "#000000",
    themeContrastSecond: "#ffffff",
    expectedThemeContrast: /** @type {const} */ (21),
    themeContrast2: "#ffffff",
    colors: () => ({ "text-primary": "#123abc", "text-secondary": "#abcdef" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeBorder: {
    colors: () => ({ "border": "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeGainPositive: {
    gainTone: "0.00000000",
    expectedGainTone: /** @type {const} */ ("neutral"),
    gainToneValue000000000: "-0.00000000",
    gainToneValue000000001: "0.00000001",
    expectedGainTonePositive: /** @type {const} */ ("positive"),
    gainTone2: "-0.00000001",
    expectedGainToneNegative: /** @type {const} */ ("negative"),
    colors: () => ({ "gain-positive": "#123abc", "gain-negative": "#abcdef", "gain-neutral": "#123abc" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeBadgeBackground: {
    colors: () => ({ "badge-background": "#123abc", "badge-foreground": "#abcdef" }),
    theme: /** @type {const} */ ("custom"),
    backgroundImage: null,
    highContrast: false
  },

  settingsThemeVisualBoundaries: { unrecognised: 0, highContrast: "true" },

  settingsThemeProjectionObservation: { backgroundMode: "repeat", backgroundModeNull: null }
};
