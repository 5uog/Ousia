/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const preferencesCases = {
  setup: { date: 2026, calendarMonthIndex: 0, calendarDay: 15 },

  notificationsPolicy: {
    enabled: true,
    quietHours: () => ({ start: "22:00", end: "07:00" }),
    quietHoursStartEnd: () => ({ start: "09:00", end: "17:00" }),
    completionNotification: "completed",
    localTime: 12,
    wholeHourMinute: 0,
    completed: false,
    failed: false,
    failureNotification: "failed",
    beforeOvernightStartHour: 21,
    lastMinuteOfHour: 59,
    overnightStartHour: 22,
    beforeOvernightEndHour: 6,
    overnightEndHour: 7,
    daytimeStartHour: 9,
    daytimeEndHour: 17,
    expectedRevision: 0,
    invalidMidnightHour: () => ({ start: "24:00", end: "07:00" }),
    equalQuietHoursBounds: () => ({ start: "07:00", end: "07:00" }),
    unexpected: true
  },

  notificationsPersistence: {
    value: () => ({
      enabled: true,
      completed: false,
      failed: true,
      quietHours: { start: "22:00", end: "07:00" }
    }),
    expectedRevision: 0,
    isRequest: "notificationChange",
    enabled: "true",
    expectedMap: () => ["log.notifications.enabled.enabled", "log.notifications.completed.disabled", "log.notifications.quietHours.saved"],
    savedRevision: 1,
    expectedChange: () => [],
    translate: "en",
    unknownLabelMessage: () => ({ id: "ui.unknown" }),
    translateJa: "ja",
    enabledDisabled: false
  },

  notificationsMigration: {
    legacyEnabledPreference: () => ({
      version: 1,
      revision: 2,
      value: { enabled: true }
    }),
    expectedValue: () => ({ enabled: true, completed: true, failed: true, quietHours: null }),
    legacyCompletionPreferences: () => ({
      version: 2,
      revision: 3,
      value: { enabled: true, completed: false }
    }),
    expectedValueEnabledCompletedFailed: () => ({ enabled: true, completed: false, failed: true, quietHours: null }),
    legacyEventPreferences: () => ({
      version: 3,
      revision: 4,
      value: { enabled: true, completed: false, failed: false }
    }),
    expectedRevision: /** @type {const} */ (4),
    migratedDisabledEventPreferences: () => ({ enabled: true, completed: false, failed: false, quietHours: null }),
    quietHours: () => ({ start: "21:00", end: "06:00" }),
    migrationWriteRevision: 4
  }
};
