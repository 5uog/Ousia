/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const projectionCases = {
  settingsAppearanceProjection: {
    backgroundImage: null,
    highContrast: false,
    colors: () => ({}),
    expectedMap: () => ["log.appearance.language.applied.en", "log.appearance.theme.applied.dark"],
    theme: /** @type {const} */ ("light"),
    expectedTheme: /** @type {const} */ ("light"),
    received: 1,
    at: -1,
    language: /** @type {const} */ ("ja"),
    isRequest: "appearanceApplied"
  },

  settingsIconLogs: {
    staticImage: () => ({ action: /** @type {const} */ ("save"), pngDataUrl: "", animation: null }),
    at: -1,
    expectedCount: /** @type {const} */ (2),
    setApplicationIcon: () => ({ action: /** @type {const} */ ("select"), selection: /** @type {const} */ ("default") }),
    setApplicationIconActionSelection: () => ({ action: /** @type {const} */ ("select"), selection: /** @type {const} */ ("custom") }),
    playSidebarCases: () => [true, false],
    enabledSidebarPlayback: "enabled",
    disabledSidebarPlayback: "disabled"
  },

  settingsAppearanceStorage: {
    applicationFailure: () => ({ id: /** @type {const} */ ("error.storage.settings") }),
    theme: /** @type {const} */ ("light")
  },

  settingsAppearanceLogs: {
    language: "ja",
    theme: "light",
    showTaskbar: true,
    showSplash: true,
    playSplashGif: true,
    languageEn: "en",
    themeDark: "dark",
    showTaskbarDisabled: false,
    showSplashDisabled: false,
    playSplashGifDisabled: false,
    expectedAppearanceMessages: () => [],
    expectedAppearanceMessagesId: () => ({ id: "log.appearance.language.en" }),
    darkThemeLog: () => ({ id: "log.appearance.theme.dark" }),
    taskbarDisabledLog: () => ({ id: "log.appearance.taskbar.disabled" }),
    splashDisabledLog: () => ({ id: "log.appearance.splash.disabled" }),
    id: "log.appearance.duration",
    gifDisabledLog: () => ({ id: "log.appearance.gif.disabled" }),
    dockDisabledLogs: () => [
      { id: "log.appearance.dock.disabled" }
    ],
    minimizedDisabledLogs: () => [
      { id: "log.appearance.minimized.disabled" }
    ]
  }
};
