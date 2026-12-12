/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../../../tooling/messages/src/catalog.cjs";
import { compileSources } from "../../helpers/compile.mjs";
import { formattingCases as testData } from "../../fixtures/settings/regional/formatting.fixture.mjs";

const root = compileSources(testData.setup.compileSources());
const load = createRequire(import.meta.url);
const { formatDecimal } = load(join(root, "src/ui/client/regional/decimal-format.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));

test(messages.logText("test.settings.regional.decimal-display"), () => {
  const samples = testData.regionalDecimalDisplay;
  const cases = samples.cases();

  for (const language of LANGUAGES) {
    for (const [value, expected] of cases) assert.equal(formatDecimal(value, language), expected);
  }
});

const { DEFAULT_REGIONAL } = load(join(root, "src/config/settings/regional/preferences.js"));
const { formatTimestamp } = load(join(root, "src/ui/client/regional/datetime.js"));
const { formatMoney } = load(join(root, "src/ui/client/regional/money-format.js"));

test(messages.logText("test.settings.regional.datetime"), () => {
  const samples = testData.regionalDatetime;
  const preferences = { ...DEFAULT_REGIONAL, dateFormat: samples.isoDateFormat, timeFormat: samples.twentyFourHourFormat, timeZone: samples.utcZone };
  const timestamp = samples.yearEndUtcTimestamp;
  assert.equal(formatTimestamp(timestamp, samples.englishLanguage, preferences), samples.expectedUtcYearEnd);
  assert.equal(formatTimestamp(timestamp, samples.japaneseLanguage, { ...preferences, dateFormat: samples.slashDateFormat, timeZone: samples.tokyoZone }), samples.expectedTokyoNewYear);
  assert.match(formatTimestamp(timestamp, samples.englishLanguage, { ...preferences, timeFormat: samples.twelveHourFormat }), samples.expectedUtcEvening());
  const eastern = { ...preferences, timeZone: samples.newYorkZone };
  assert.match(formatTimestamp(samples.beforeDaylightSavingTransition, samples.englishLanguage, eastern), samples.expectedPreTransitionLocalTime());
  assert.match(formatTimestamp(samples.daylightSavingTransition, samples.englishLanguage, eastern), samples.expectedPostTransitionLocalTime());
  assert.equal(formatTimestamp(samples.invalidTimestamp, samples.englishLanguage, preferences), samples.expectedUnavailableTimestamp);
});

test(messages.logText("test.settings.regional.numeric"), () => {
  const samples = testData.regionalNumeric;
  assert.equal(formatDecimal(samples.groupingInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, grouping: samples.spaceGrouping }), samples.expectedSpaceGrouped);
  assert.equal(formatDecimal(samples.groupingInput, samples.japaneseLanguage, { ...DEFAULT_REGIONAL, grouping: samples.disabledGrouping }), samples.expectedUngrouped);
  assert.equal(formatDecimal(samples.evenTieInput, samples.englishLanguage, DEFAULT_REGIONAL, samples.twoDecimalPlaces), samples.expectedEvenTieRoundedDown);
  assert.equal(formatDecimal(samples.oddTieInput, samples.englishLanguage, DEFAULT_REGIONAL, samples.twoDecimalPlaces), samples.expectedOddTieRoundedUp);
  assert.equal(formatDecimal(samples.negativeRoundsToZero, samples.englishLanguage, { ...DEFAULT_REGIONAL, zeroFormat: samples.dashZeroFormat }, samples.twoDecimalPlaces), samples.expectedZeroDash);
  assert.equal(formatDecimal(samples.missingInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, zeroFormat: samples.dashZeroFormat }), samples.expectedUnavailableDecimal);
  assert.equal(formatDecimal(samples.negativeInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, negativeFormat: samples.parenthesizedNegativeFormat }), samples.expectedParenthesizedNegative);
  assert.equal(formatDecimal(samples.negativeInput, samples.japaneseLanguage, { ...DEFAULT_REGIONAL, negativeFormat: samples.triangleNegativeFormat }), samples.expectedTriangleNegative);
  assert.equal(formatDecimal(samples.positiveInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, positiveSign: samples.explicitPositiveSign }), samples.expectedSignedPositive);
  assert.equal(formatDecimal(samples.zeroInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, positiveSign: samples.explicitPositiveSign, zeroFormat: samples.fixedZeroFormat }), samples.expectedFixedZero);
  assert.equal(formatDecimal(samples.scaledZeroInput, samples.englishLanguage, { ...DEFAULT_REGIONAL, zeroFormat: samples.integerZeroFormat }), samples.expectedIntegerZero);
  assert.equal(formatDecimal(samples.precisionInput, samples.englishLanguage, DEFAULT_REGIONAL, samples.threeDecimalPlaces), samples.expectedThreeDecimalPlaces);
  const scientific = { ...DEFAULT_REGIONAL, scientific: samples.automaticScientificNotation };
  assert.equal(formatDecimal(samples.upperScientificBoundary, samples.englishLanguage, scientific), samples.expectedUpperScientificBoundary);
  assert.equal(formatDecimal(samples.belowUpperScientificBoundary, samples.englishLanguage, scientific), samples.expectedBelowUpperScientificBoundary);
  assert.equal(formatDecimal(samples.belowLowerScientificBoundary, samples.englishLanguage, scientific), samples.expectedSmallScientificNotation);
  assert.equal(formatDecimal(samples.lowerScientificBoundary, samples.englishLanguage, scientific), samples.expectedLowerScientificBoundary);
  assert.equal(formatDecimal(samples.mantissaCarryInput, samples.englishLanguage, scientific), samples.expectedMantissaCarry);
  assert.equal(formatDecimal(samples.scientificInput, samples.englishLanguage, scientific), samples.expectedSmallScientificNotation);
  assert.equal(formatDecimal(samples.nonFiniteInput, samples.englishLanguage, scientific), samples.expectedUnavailableDecimal);
});

test(messages.logText("test.settings.regional.money"), () => {
  const samples = testData.regionalMoney;
  const preferences = { ...DEFAULT_REGIONAL, moneyUnit: samples.moneyUnit, moneyPrecision: samples.moneyPrecision };
  assert.deepEqual(formatMoney(samples.belowManThreshold, samples.yenCurrency, samples.englishLanguage, preferences), samples.expectedBelowManThreshold());
  assert.equal(formatMoney(samples.manThreshold, samples.yenCurrency, samples.englishLanguage, preferences).amount, samples.expectedManAmount);
  assert.equal(formatMoney(samples.negativeMillionYen, samples.yenCurrency, samples.englishLanguage, preferences).amount, samples.expectedNegativeMillionYen);
  assert.deepEqual(formatMoney(samples.millionDollarInput, samples.dollarCurrency, samples.englishLanguage, preferences), samples.expectedDollarWithoutYenScaling());
  const symbol = { ...preferences, currencyFormat: samples.symbolCurrencyFormat };
  assert.match(formatMoney(samples.unitAmount, samples.yenCurrency, samples.japaneseLanguage, symbol).unit, samples.expectedYenSymbol());
  assert.match(formatMoney(samples.unitAmount, samples.yuanCurrency, samples.japaneseLanguage, symbol).unit, samples.expectedYuanSymbol());
  assert.match(formatMoney(samples.unitAmount, samples.dollarCurrency, samples.englishLanguage, { ...preferences, currencyFormat: samples.nameCurrencyFormat }).unit, samples.expectedDollarName());
});
