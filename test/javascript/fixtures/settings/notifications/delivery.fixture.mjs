/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const deliveryCases = {
  notificationsDelivery: {
    initiallyShown: false,
    shown: true,
    expectedUnsupportedNotifications: 0,
    expectedUnsupportedPreparations: 0,
    expectedDeduplicatedNotifications: 1,
    expectedRevealCount: 1,
    notificationsEnabled: true,
    notificationLanguage: "en",
    firstJobId: "first-job",
    completedOutcome: "completed",
    expectedMessageLanguage: "en",
    completedMessage: () => ({ id: "ui.notifications.job.completed" }),
    expectedCompletedSounds: () => ["completed"],
    secondJobId: "second-job",
    failedOutcome: "failed",
    failedEvent: () => ({}),
    deliveryFailureDetail: "fixture failure",
    expectedFailureDetails: () => ["fixture failure"],
    expectedDeliveredCount: /** @type {const} */ (2),
    notificationsDisabled: false,
    thirdJobId: "third-job",
    expectedPreparations: /** @type {const} */ (2)
  }
};
