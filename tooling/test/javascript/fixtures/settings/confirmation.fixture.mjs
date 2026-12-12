/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const confirmationCases = {
  settingsExitConfirmationCancel: {
    expectedExits: /** @type {const} */ (2),
    expectedConfirmations: /** @type {const} */ (2),
    expectedLogs: () => ["log.app.quit.requested", "log.app.quit.cancelled", "log.app.quit.confirmed"],
    expectedErrors: () => []
  },

  settingsExitConfirmationStale: {
    expectedLogs: () => []
  },

  settingsConfirmationDialog: {
    expectedDEFAULTCONFIRMATIONSTYLE: /** @type {const} */ ("application"),
    expectedCONFIRMATIONSTYLES: () => ["application", "system"],
    id: "ui.licence.decline",
    idUiCancel: "ui.cancel",
    confirmationContentSecond: "quit",
    accepted: true,
    acceptedDisabled: false,
    expectedLength: /** @type {const} */ (2),
    at: -1,
    acceptedNull: null,
    style: "system",
    showNativeConfirmationSecond: null,
    styleApplication: "application"
  },

  settingsConfirmationInvalidatedQueue: { style: "system", confirmationContentSecond: "quit", resolveNative: true, expectedNativeRequests: /** @type {const} */ (2) }
};
