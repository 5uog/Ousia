/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const topmostCases = {
  settingsTopmostDelayed: {
    connect: "alwaysOnTop",
    key: "alwaysOnTop",
    value: true,
    expectedStatus: /** @type {const} */ ("pending"),
    expectedStatusApplied: /** @type {const} */ ("applied"),
    expectedFailures: () => []
  },

  settingsTopmostHidden: {
    connect: "alwaysOnTop",
    setVisible: false,
    key: "alwaysOnTop",
    value: true,
    expectedStatus: /** @type {const} */ ("pending"),
    expectedMap: () => ["log.desktop.saved"],
    setVisibleEnabled: true,
    setMinimized: true,
    applyStored: "alwaysOnTop",
    setMinimizedDisabled: false,
    expectedStatusApplied: /** @type {const} */ ("applied"),
    expectedFailures: () => [],
    expectedSavedAndAppliedLogs: () => ["log.desktop.saved", "log.desktop.applied"]
  },

  settingsTopmostSuperseded: {
    connect: "alwaysOnTop",
    applyStored: "alwaysOnTop",
    key: "alwaysOnTop",
    value: true,
    expectedStatus: /** @type {const} */ ("applied"),
    expectedFailures: () => []
  },

  settingsTopmostRejected: {
    connect: "alwaysOnTop",
    key: "alwaysOnTop",
    value: true,
    expectedStatus: /** @type {const} */ ("failed"),
    at: 0,
    expectedAt: () => ({ key: "alwaysOnTop", error: "error.desktop.apply" }),
    applyStored: "alwaysOnTop",
    expectedStatusApplied: /** @type {const} */ ("applied")
  },

  settingsTopmostRetry: { apply: true }
};
