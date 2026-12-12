/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const formattingCases = {
  setup: {
    compileSources: () => ["config", "constants", "helpers", "ui/client/regional"]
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
    isoDateFormat: "iso",
    twentyFourHourFormat: "h24",
    utcZone: "UTC",
    yearEndUtcTimestamp: /** @type {const} */ ("2026-12-31T23:45:01Z"),
    englishLanguage: "en",
    expectedUtcYearEnd: /** @type {const} */ ("2026-12-31 23:45:01"),
    japaneseLanguage: "ja",
    slashDateFormat: "slash",
    tokyoZone: "Asia/Tokyo",
    expectedTokyoNewYear: /** @type {const} */ ("2027/01/01 08:45:01"),
    twelveHourFormat: "h12",
    expectedUtcEvening: () => /2026-12-31 11:45:01\sPM/u,
    newYorkZone: "America/New_York",
    beforeDaylightSavingTransition: "2026-03-08T06:59:59Z",
    expectedPreTransitionLocalTime: () => /2026-03-08 0?1:59:59/u,
    daylightSavingTransition: "2026-03-08T07:00:00Z",
    expectedPostTransitionLocalTime: () => /2026-03-08 0?3:00:00/u,
    invalidTimestamp: "invalid",
    expectedUnavailableTimestamp: /** @type {const} */ ("—")
  },

  regionalNumeric: {
    groupingInput: "1234567.89",
    englishLanguage: "en",
    spaceGrouping: "space",
    expectedSpaceGrouped: /** @type {const} */ ("1 234 567.89"),
    japaneseLanguage: "ja",
    disabledGrouping: "none",
    expectedUngrouped: /** @type {const} */ ("1234567.89"),

    evenTieInput: "1.005",
    twoDecimalPlaces: "2",
    expectedEvenTieRoundedDown: /** @type {const} */ ("1.00"),
    oddTieInput: "1.015",
    expectedOddTieRoundedUp: /** @type {const} */ ("1.02"),

    negativeRoundsToZero: "-0.001",
    dashZeroFormat: "dash",
    expectedZeroDash: /** @type {const} */ ("–"),
    missingInput: null,
    expectedUnavailableDecimal: /** @type {const} */ ("—"),

    negativeInput: "-123.45",
    parenthesizedNegativeFormat: "parentheses",
    expectedParenthesizedNegative: /** @type {const} */ ("(123.45)"),
    triangleNegativeFormat: "triangle",
    expectedTriangleNegative: /** @type {const} */ ("△123.45"),

    positiveInput: "123.45",
    explicitPositiveSign: "shown",
    expectedSignedPositive: /** @type {const} */ ("+123.45"),

    zeroInput: "0",
    fixedZeroFormat: "fixed",
    expectedFixedZero: /** @type {const} */ ("0.00"),
    scaledZeroInput: "0.000",
    integerZeroFormat: "integer",
    expectedIntegerZero: /** @type {const} */ ("0"),

    precisionInput: "0.123456",
    threeDecimalPlaces: "3",
    expectedThreeDecimalPlaces: /** @type {const} */ ("0.123"),

    automaticScientificNotation: "auto",
    upperScientificBoundary: "1000000000",
    expectedUpperScientificBoundary: /** @type {const} */ ("1.00000e9"),
    belowUpperScientificBoundary: "999999999",
    expectedBelowUpperScientificBoundary: /** @type {const} */ ("999,999,999"),
    belowLowerScientificBoundary: "0.0000001",
    expectedSmallScientificNotation: /** @type {const} */ ("1.00000e-7"),
    lowerScientificBoundary: "0.000001",
    expectedLowerScientificBoundary: /** @type {const} */ ("0.000001"),
    mantissaCarryInput: "9999995000",
    expectedMantissaCarry: /** @type {const} */ ("1.00000e10"),

    scientificInput: "1e-7",
    nonFiniteInput: "Infinity"
  },

  regionalMoney: {
    moneyUnit: "auto",
    moneyPrecision: "2",
    belowManThreshold: "9999",
    yenCurrency: "JPY",
    englishLanguage: "en",
    expectedBelowManThreshold: () => ({ amount: "9,999.00", unit: "JPY" }),
    manThreshold: "10000",
    expectedManAmount: /** @type {const} */ ("1.00"),
    negativeMillionYen: "-1000000",
    expectedNegativeMillionYen: /** @type {const} */ ("−1.00"),
    millionDollarInput: "1000000",
    dollarCurrency: "USD",
    expectedDollarWithoutYenScaling: () => ({ amount: "1,000,000.00", unit: "USD" }),
    symbolCurrencyFormat: "symbol",
    unitAmount: "1",
    japaneseLanguage: "ja",
    expectedYenSymbol: () => /JPY/u,
    yuanCurrency: "CNY",
    expectedYuanSymbol: () => /CNY/u,
    nameCurrencyFormat: "name",
    expectedDollarName: () => /USD/u
  }
};
