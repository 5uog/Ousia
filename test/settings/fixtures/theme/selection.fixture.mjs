/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const selectionCases = {
  settingsSystemTheme: {
    theme: /** @type {const} */ ("system"),
    backgroundImage: null,
    highContrast: false,
    colors: () => ({}),
    expectedResolvedTheme: /** @type {const} */ ("dark"),
    expectedTheme: /** @type {const} */ ("system"),
    expectedResolvedThemeLight: /** @type {const} */ ("light"),
    themeDark: /** @type {const} */ ("dark"),
    at: -1,
    themeLight: "light",
    systemDarkPreference: true,
    expectedResolveTheme: /** @type {const} */ ("light"),
    isErrorId: "error.appearance.projection",
    isErrorIdDiagnosticAppearanceProjection: "diagnostic.appearance.projection",
    localizedLightTheme: /** @type {const} */ ("light"),
    lightThemeLabel: () => ({ id: "ui.theme.light" }),
    darkThemeLabel: () => ({ id: "ui.theme.dark" }),
    replace: "{expected}",
    observedThemePlaceholder: "{observed}",
    expectedError: () => ({ id: "error.appearance.projection" }),
    expectedTemplate: () => /\{\w+\}/u
  },

  settingsThemeSchedule: {
    date: 2026,
    calendarMonthIndex: 0,
    calendarDay: 1,
    daytimeBoundaryCases: () => [
      [6, 59, "dark"],
      [7, 0, "light"],
      [18, 59, "light"],
      [19, 0, "dark"],
      [0, 0, "dark"]
    ],
    overnight: () => ({ light: "20:00", dark: "06:00" }),
    at: 0,
    wholeHourMinute: 0,
    expectedScheduledTheme: /** @type {const} */ ("light"),
    overnightEndHour: 6,
    expectedScheduledThemeDark: /** @type {const} */ ("dark"),
    isThemeSchedule: () => ({ light: "24:00", dark: "06:00" }),
    isThemeScheduleLightDark: () => ({ light: "06:00", dark: "06:00" }),
    themeSchedule: () => ({ light: "12:00", dark: "12:00" }),
    latestLogIndex: -1,
    lastMinuteBeforeTransition: 59,
    theme: /** @type {const} */ ("scheduled"),
    backgroundImage: null,
    highContrast: false,
    colors: () => ({}),
    daytimeTransitionHour: 7,
    expectedResolvedTheme: /** @type {const} */ ("light"),
    themeLight: /** @type {const} */ ("light")
  },

  settingsCustomTheme: {
    isCustomTheme: () => ({
      base: "system",
      colors: {}
    }),
    isCustomThemeBaseColorsCss: () => ({
      base: "dark",
      colors: {},
      css: "body {}"
    }),
    theme: /** @type {const} */ ("custom"),
    customTheme: () => ({
      base: /** @type {const} */ ("light"),
      colors: {}
    }),
    expectedResolvedTheme: /** @type {const} */ ("light"),
    at: -1,
    themeLight: /** @type {const} */ ("light"),
    backgroundImage: null,
    highContrast: false,
    colors: () => ({}),
    isRequest: "reportRendererOperation"
  }
};
