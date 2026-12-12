/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const badgeCases = {
  notificationsBadge: {
    navigate: /** @type {const} */ ("jobs"),
    log: () => ({ id: /** @type {const} */ ("log.started") }),
    logId: () => ({ id: /** @type {const} */ ("log.job.failed") }),
    logSecond: /** @type {const} */ ("warning"),
    expectedUnread: /** @type {const} */ (2),
    hidden: () => ({
      expectedRevision: 0,
      value: {
        visible: false,
        levels: [/** @type {const} */ ("error")]
      }
    }),
    isRequest: "badgeChange",
    logThird: "first diagnostic",
    logSecondError: /** @type {const} */ ("error"),
    logThirdSecondDiagnostic: "second diagnostic",
    at: -1,
    expectedCount: /** @type {const} */ (2),
    changeBadge: () => ({
      expectedRevision: 1,
      value: {
        visible: true,
        levels: [/** @type {const} */ ("error")]
      }
    }),
    expectedValue: () => ({
      visible: true,
      levels: ["error"]
    }),
    isBadgeChange: () => ({
      expectedRevision: 2,
      value: {
        visible: true,
        levels: ["error", "error"]
      }
    }),
    expectedRevision: 1,
    navigateLogs: /** @type {const} */ ("logs"),
    setVisible: true,
    expectedRevisionValue2: 2,
    id: /** @type {const} */ ("log.started"),
    idLogJobCompleted: /** @type {const} */ ("log.job.completed")
  },

  badgeMigration: {
    writeSecond: () => ({
      version: 1,
      revision: 8,
      value: { visible: false }
    }),
    expectedRevision: /** @type {const} */ (8),
    expectedValue: () => ({
      visible: false,
      levels: ["info", "warning", "error"]
    }),
    change: () => ({
      expectedRevision: 8,
      value: {
        visible: true,
        levels: ["error"]
      }
    }),
    expectedValueVisibleLevels: () => ({
      visible: true,
      levels: ["error"]
    })
  }
};
