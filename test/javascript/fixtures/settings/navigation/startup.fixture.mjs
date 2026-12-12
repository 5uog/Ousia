/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const startupCases = {
  settingsInitialNavigation: {
    isNavigationDestination: "unregistered",
    key: "startupPage",
    value: "settings:theme",
    expectedSettingsCategory: /** @type {const} */ ("theme"),
    confirmStartupNavigation: () => ({ page: /** @type {const} */ ("jobs"), category: /** @type {const} */ ("general") }),
    confirmStartupNavigationPageCategory: () => ({ page: /** @type {const} */ ("settings"), category: /** @type {const} */ ("theme") }),
    expectedStatus: /** @type {const} */ ("applied"),
    isRequest: "ready",
    input: () => ({ page: "settings", category: "theme" })
  },

  settingsRestoreNavigation: {
    key: "startupPage",
    value: "jobs",
    keyRestorePage: "restorePage",
    valueEnabled: true,
    pageCases: () => /** @type {const} */ (["jobs", "logs", "settings"]),
    category: /** @type {const} */ ("theme"),
    obsoleteStoredPage: () => ({ page: "obsolete", category: "theme" }),
    expectedPage: /** @type {const} */ ("jobs")
  }
};
