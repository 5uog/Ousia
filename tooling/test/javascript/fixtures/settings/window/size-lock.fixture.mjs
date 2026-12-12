/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const sizeLockCases = {
  settingsSizeLock: {
    connect: "sizeLocked",
    key: "sizeLocked",
    value: true,
    expectedStatus: /** @type {const} */ ("pending"),
    applyStored: "sizeLocked",
    apply: false,
    valueDisabled: false,
    expectedStatusFailed: /** @type {const} */ ("failed"),
    expectedFailures: () => [
      { key: "sizeLocked", error: "error.desktop.apply" }
    ],
    get: "sizeLocked",
    expectedStatusApplied: /** @type {const} */ ("applied")
  }
};
