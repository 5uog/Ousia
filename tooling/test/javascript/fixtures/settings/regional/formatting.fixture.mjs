/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const formattingCases = {
  setup: {
    compileSources: () => ["config", "constants", "ui/client/regional"]
  },

  regionalDecimalDisplay: {
    cases: () => [
      ["0", "0"],
      ["0.000", "0.000"],
      ["1234567.0001", "1,234,567.0001"],
      ["-1234567.0001", "−1,234,567.0001"],
      ["-0.000000000000000001", "−0.000000000000000001"],
      ["900719925474099312345678901234567890.123456789012345678", "900,719,925,474,099,312,345,678,901,234,567,890.123456789012345678"]
    ]
  },

  regionalDatetime: {
    dateFormat: "iso",
    timeFormat: "h24",
    timeZone: "UTC",
    timestamp: /** @type {const} */ ("2026-12-31T23:45:01Z"),
    formatTimestampSecond: "en",
    expectedFormatTimestamp: /** @type {const} */ ("2026-12-31 23:45:01"),
    formatTimestampSecondJa: "ja",
    dateFormatSlash: "slash",
    timeZoneTokyo: "Asia/Tokyo",
    expectedFormatTimestampValue01084501: /** @type {const} */ ("2027/01/01 08:45:01"),
    timeFormatH12: "h12",
    expectedFormatTimestamp2: () => /2026-12-31 11:45:01\sPM/u,
    timeZoneNewYork: "America/New_York",
    formatTimestamp: "2026-03-08T06:59:59Z",
    expectedFormatTimestamp3: () => /2026-03-08 0?1:59:59/u,
    formatTimestampValue20260308T070000Z: "2026-03-08T07:00:00Z",
    expectedFormatTimestamp4: () => /2026-03-08 0?3:00:00/u,
    formatTimestampInvalid: "invalid",
    expectedFormatTimestamp5: /** @type {const} */ ("—")
  },

  regionalNumeric: {
    formatDecimal: "1234567.89",
    formatDecimalSecond: "en",
    grouping: "space",
    expectedFormatDecimal: /** @type {const} */ ("1 234 567.89"),
    formatDecimalSecondJa: "ja",
    groupingNone: "none",
    expectedFormatDecimalValue123456789: /** @type {const} */ ("1234567.89"),

    formatDecimalValue1005: "1.005",
    formatDecimalFourth: "2",
    expectedFormatDecimalValue100: /** @type {const} */ ("1.00"),
    formatDecimalValue1015: "1.015",
    expectedFormatDecimalValue102: /** @type {const} */ ("1.02"),

    formatDecimalValue0001: "-0.001",
    zeroFormat: "dash",
    expectedFormatDecimal2: /** @type {const} */ ("–"),
    formatDecimalNull: null,
    expectedFormatDecimal3: /** @type {const} */ ("—"),

    formatDecimalValue12345: "-123.45",
    negativeFormat: "parentheses",
    expectedFormatDecimal4: /** @type {const} */ ("(123.45)"),
    negativeFormatTriangle: "triangle",
    expectedFormatDecimal5: /** @type {const} */ ("△123.45"),

    formatDecimal2: "123.45",
    positiveSign: "shown",
    expectedFormatDecimal6: /** @type {const} */ ("+123.45"),

    formatDecimalValue0: "0",
    zeroFormatFixed: "fixed",
    expectedFormatDecimalValue000: /** @type {const} */ ("0.00"),
    formatDecimalValue0000: "0.000",
    zeroFormatInteger: "integer",
    expectedFormatDecimalValue0: /** @type {const} */ ("0"),

    formatDecimalValue0123456: "0.123456",
    formatDecimalFourthValue3: "3",
    expectedFormatDecimalValue0123: /** @type {const} */ ("0.123"),

    scientific: "auto",
    formatDecimalValue1000000000: "1000000000",
    expectedFormatDecimalValue100000e9: /** @type {const} */ ("1.00000e9"),
    formatDecimalValue999999999: "999999999",
    expectedFormatDecimal7: /** @type {const} */ ("999,999,999"),
    formatDecimalValue00000001: "0.0000001",
    expectedFormatDecimalValue100000e7: /** @type {const} */ ("1.00000e-7"),
    formatDecimalValue0000001: "0.000001",
    expectedFormatDecimalValue0000001: /** @type {const} */ ("0.000001"),
    formatDecimalValue9999995000: "9999995000",
    expectedFormatDecimalValue100000e10: /** @type {const} */ ("1.00000e10"),

    formatDecimalValue1e7: "1e-7",
    formatDecimalInfinity: "Infinity"
  },

  regionalMoney: {
    moneyUnit: "auto",
    moneyPrecision: "2",
    formatMoney: "9999",
    formatMoneySecond: "JPY",
    formatMoneyThird: "en",
    expectedFormatMoney: () => ({ amount: "9,999.00", unit: "JPY" }),
    formatMoneyValue10000: "10000",
    expectedAmount: /** @type {const} */ ("1.00"),
    formatMoneyValue1000000: "-1000000",
    expectedAmount2: /** @type {const} */ ("−1.00"),
    formatMoney2: "1000000",
    formatMoneySecondUSD: "USD",
    expectedFormatMoneyAmountUnit: () => ({ amount: "1,000,000.00", unit: "USD" }),
    currencyFormat: "symbol",
    formatMoneyValue1: "1",
    formatMoneyThirdJa: "ja",
    expectedUnit: () => /JPY/u,
    formatMoneySecondCNY: "CNY",
    expectedUnit2: () => /CNY/u,
    currencyFormatName: "name",
    expectedUnit3: () => /USD/u
  }
};
