/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const opacityAndTitleBarCases = {
  settingsOpacity: {
    createWindowOpacity: null,
    supportedOpacityPlatform: true,
    connect: "opacity",
    key: "opacity",
    expectedStatus: /** @type {const} */ ("applied"),
    expectedMap: () => ["log.desktop.saved", "log.desktop.applied"],
    get: "opacity",
    applyStored: "opacity",
    expectedLength: /** @type {const} */ (2),
    expectedStatusFailed: /** @type {const} */ ("failed"),
    expectedFailures: () => [
      { key: "opacity", error: "error.desktop.apply" }
    ],
    expectedStatusPending: /** @type {const} */ ("pending"),
    unsupportedOpacityPlatform: false
  },

  settingsInactiveOpacity: {
    supportedInactiveOpacity: true,
    key: "inactiveOpacity",
    expectedStatus: /** @type {const} */ ("pending"),
    expectedMap: () => ["log.desktop.saved"],
    expectedStatusApplied: /** @type {const} */ ("applied")
  },

  settingsTitleBar: {
    expectedValue: /** @type {const} */ ("system"),
    key: "titleBar",
    value: "custom",
    expectedStatus: /** @type {const} */ ("pending"),
    expectedMap: () => ["log.desktop.saved"],
    recordEffective: "titleBar",
    effectiveSystemTitleBar: "system",
    expectedEffective: /** @type {const} */ ("system"),
    get: "titleBar",
    expectedGet: /** @type {const} */ ("custom"),
    effectiveCustomTitleBar: "custom",
    expectedStatusApplied: /** @type {const} */ ("applied"),
    expectedSavedAndAppliedLogs: () => ["log.desktop.saved", "log.desktop.applied"],
    isRequest: "titleBarObserved",
    input: true,
    inputDisabled: false,
    inputCustom: "custom"
  },

  settingsTitleBarObservation: {
    observerModuleParameters: () => ["exports", "require"],
    visibleOverlayState: () => ({ visible: true }),
    event: "geometrychange",
    expectedSent: () => [true],
    requestsAfterVisibilityChanges: () => [true, false, true],
    ok: true,
    value: true,
    expectedFailures: () => [],
    okDisabled: false,
    error: () => ({ id: "error.settings.conflict" }),
    requestsAfterRejectedObservation: () => [true, false, true, true],
    requestsAfterRetry: () => [true, false, true, true, true],
    requestsBeforeDisconnect: () => [true, false, true, true, true, false],
    requestsAfterUnavailableOverlay: () => [true, false, true, true, true, false, false]
  },

  settingsTitleBarPalette: {
    date: 2026,
    calendarMonthIndex: 0,
    calendarDay: 1,
    dateFourth: 6,
    dateFifth: 59,
    theme: /** @type {const} */ ("dark"),
    createWindowTitleBar: /** @type {const} */ ("custom"),
    dark: () => ({ color: "#00000000", symbolColor: "#ffffff" }),
    light: () => ({ color: "#00000000", symbolColor: "#000000" }),
    titleBarStyle: "hidden",
    createWindowTitleBarSystem: /** @type {const} */ ("system"),
    expectedSubmitted: () => [],
    update: () => ({ theme: /** @type {const} */ ("light") }),
    updateTheme: () => ({ theme: /** @type {const} */ ("dark") }),
    systemThemeUpdate: () => ({ theme: /** @type {const} */ ("system") }),
    scheduledThemeUpdate: () => ({ theme: /** @type {const} */ ("scheduled") }),
    expectedLength: /** @type {const} */ (4),
    scheduledTransitionHour: 7,
    scheduledTransitionMinute: 0,
    at: -1,
    updateThemeCustomTheme: () => ({
      theme: /** @type {const} */ ("custom"),
      customTheme: {
        base: /** @type {const} */ ("dark"),
        colors: {}
      }
    }),
    updateCustomTheme: () => ({
      customTheme: {
        base: /** @type {const} */ ("dark"),
        colors: { background: "#f0f0f0" }
      }
    }),
    customLightPaletteUpdate: () => ({
      customTheme: {
        base: /** @type {const} */ ("light"),
        colors: { background: "#101010" }
      }
    }),
    expectedPaletteSubmissionCount: /** @type {const} */ (8),
    assertFixedLog: () => ({ id: "log.window.title_bar.palette.failed" })
  }
};
