/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const preferencesCases = {
  setup: {
    selected: () => ({ dateFormat: "iso", timeFormat: "h24", timeZone: "Asia/Tokyo", grouping: "space", moneyPrecision: "2", percentPrecision: "3", moneyUnit: "auto", currencyFormat: "name", negativeFormat: "parentheses", positiveSign: "shown", zeroFormat: "dash", scientific: "auto" })
  },

  regionalPersistence: {
    regionalDatabaseFilename: "regional.sqlite3",
    expectedSize: /** @type {const} */ (12),
    observe: 0,
    expectedObserve: () => [],
    expectedRevision: 0,
    expectedId: /** @type {const} */ ("log.regional.saved"),
    translate: "ja",
    translateEn: "en",
    revisionAfterPreferenceChange: 1,
    expectedLength: /** @type {const} */ (12),
    isRegionalChange: () => ({ expectedRevision: 0, field: "timeZone", value: "Invalid/Zone" }),
    isRegionalChangeExpectedRevisionFieldValue: () => ({ expectedRevision: 0, field: "moneyPrecision", value: "19" }),
    unexpectedFieldRequest: () => ({ expectedRevision: 0, field: "grouping", value: "comma", extra: true }),
    regionalOptions: "timeZone",
    regionalTimezone: "Asia/Tokyo",
    includes: "Asia/Tokyo",
    change: () => ({ field: "grouping", value: "comma", expectedRevision: 1 })
  }
};
