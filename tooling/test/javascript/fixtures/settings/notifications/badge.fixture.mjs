/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

/** @typedef {import("../../../../../../src/config/settings/notifications/badge.js").BadgeChange} BadgeChange */

export const badgeCases = {
  notificationsBadge: {
    jobsPage: /** @type {const} */ ("jobs"),
    startupMessage: () => ({ id: /** @type {const} */ ("log.started") }),
    failedJobMessage: () => ({ id: /** @type {const} */ ("log.job.failed") }),
    warningLevel: /** @type {const} */ ("warning"),
    errorLevel: /** @type {const} */ ("error"),
    initialUnread: 2,
    requestId: "badgeChange",

    /** @returns {BadgeChange} */
    hideErrors: () => ({
      expectedRevision: 0,
      value: {
        visible: false,
        levels: ["error"]
      }
    }),
    unreadWhileHidden: 0,
    firstDiagnostic: "first diagnostic",
    secondDiagnostic: "second diagnostic",
    latestLogIndex: -1,
    aggregatedCount: 2,

    /** @returns {BadgeChange} */
    showErrors: () => ({
      expectedRevision: 1,
      value: {
        visible: true,
        levels: ["error"]
      }
    }),
    unreadAfterShowingErrors: 1,
    persistedErrorPreferences: () => ({
      visible: true,
      levels: ["error"]
    }),
    duplicateLevels: () => ({
      expectedRevision: 2,
      value: {
        visible: true,
        levels: ["error", "error"]
      }
    }),
    staleRevision: 1,
    currentRevision: 2,

    logsPage: /** @type {const} */ ("logs"),
    windowVisible: true,
    unreadWhileReading: 0,
    startupLogId: /** @type {const} */ ("log.started"),
    completedJobLogId: /** @type {const} */ ("log.job.completed")
  },

  badgeMigration: {
    legacyRecord: () => ({
      version: 1,
      revision: 8,
      value: { visible: false }
    }),
    migratedRevision: 8,
    migratedPreferences: () => ({
      visible: false,
      levels: ["info", "warning", "error"]
    }),
    /** @returns {BadgeChange} */
    changeToErrors: () => ({
      expectedRevision: 8,
      value: {
        visible: true,
        levels: ["error"]
      }
    }),
    persistedPreferences: () => ({
      visible: true,
      levels: ["error"]
    })
  }
};
