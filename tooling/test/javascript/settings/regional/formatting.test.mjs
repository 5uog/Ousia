/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../../../messages/src/catalog.cjs";
import { compileSources } from "../../fixtures/compile.fixture.mjs";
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
  const preferences = { ...DEFAULT_REGIONAL, dateFormat: samples.dateFormat, timeFormat: samples.timeFormat, timeZone: samples.timeZone };
  const timestamp = samples.timestamp;
  assert.equal(formatTimestamp(timestamp, samples.formatTimestampSecond, preferences), samples.expectedFormatTimestamp);
  assert.equal(formatTimestamp(timestamp, samples.formatTimestampSecondJa, { ...preferences, dateFormat: samples.dateFormatSlash, timeZone: samples.timeZoneTokyo }), samples.expectedFormatTimestampValue01084501);
  assert.match(formatTimestamp(timestamp, samples.formatTimestampSecond, { ...preferences, timeFormat: samples.timeFormatH12 }), samples.expectedFormatTimestamp2());
  const eastern = { ...preferences, timeZone: samples.timeZoneNewYork };
  assert.match(formatTimestamp(samples.formatTimestamp, samples.formatTimestampSecond, eastern), samples.expectedFormatTimestamp3());
  assert.match(formatTimestamp(samples.formatTimestampValue20260308T070000Z, samples.formatTimestampSecond, eastern), samples.expectedFormatTimestamp4());
  assert.equal(formatTimestamp(samples.formatTimestampInvalid, samples.formatTimestampSecond, preferences), samples.expectedFormatTimestamp5);
});

test(messages.logText("test.settings.regional.numeric"), () => {
  const samples = testData.regionalNumeric;
  assert.equal(formatDecimal(samples.formatDecimal, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, grouping: samples.grouping }), samples.expectedFormatDecimal);
  assert.equal(formatDecimal(samples.formatDecimal, samples.formatDecimalSecondJa, { ...DEFAULT_REGIONAL, grouping: samples.groupingNone }), samples.expectedFormatDecimalValue123456789);
  assert.equal(formatDecimal(samples.formatDecimalValue1005, samples.formatDecimalSecond, DEFAULT_REGIONAL, samples.formatDecimalFourth), samples.expectedFormatDecimalValue100);
  assert.equal(formatDecimal(samples.formatDecimalValue1015, samples.formatDecimalSecond, DEFAULT_REGIONAL, samples.formatDecimalFourth), samples.expectedFormatDecimalValue102);
  assert.equal(formatDecimal(samples.formatDecimalValue0001, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, zeroFormat: samples.zeroFormat }, samples.formatDecimalFourth), samples.expectedFormatDecimal2);
  assert.equal(formatDecimal(samples.formatDecimalNull, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, zeroFormat: samples.zeroFormat }), samples.expectedFormatDecimal3);
  assert.equal(formatDecimal(samples.formatDecimalValue12345, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, negativeFormat: samples.negativeFormat }), samples.expectedFormatDecimal4);
  assert.equal(formatDecimal(samples.formatDecimalValue12345, samples.formatDecimalSecondJa, { ...DEFAULT_REGIONAL, negativeFormat: samples.negativeFormatTriangle }), samples.expectedFormatDecimal5);
  assert.equal(formatDecimal(samples.formatDecimal2, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, positiveSign: samples.positiveSign }), samples.expectedFormatDecimal6);
  assert.equal(formatDecimal(samples.formatDecimalValue0, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, positiveSign: samples.positiveSign, zeroFormat: samples.zeroFormatFixed }), samples.expectedFormatDecimalValue000);
  assert.equal(formatDecimal(samples.formatDecimalValue0000, samples.formatDecimalSecond, { ...DEFAULT_REGIONAL, zeroFormat: samples.zeroFormatInteger }), samples.expectedFormatDecimalValue0);
  assert.equal(formatDecimal(samples.formatDecimalValue0123456, samples.formatDecimalSecond, DEFAULT_REGIONAL, samples.formatDecimalFourthValue3), samples.expectedFormatDecimalValue0123);
  const scientific = { ...DEFAULT_REGIONAL, scientific: samples.scientific };
  assert.equal(formatDecimal(samples.formatDecimalValue1000000000, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimalValue100000e9);
  assert.equal(formatDecimal(samples.formatDecimalValue999999999, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimal7);
  assert.equal(formatDecimal(samples.formatDecimalValue00000001, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimalValue100000e7);
  assert.equal(formatDecimal(samples.formatDecimalValue0000001, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimalValue0000001);
  assert.equal(formatDecimal(samples.formatDecimalValue9999995000, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimalValue100000e10);
  assert.equal(formatDecimal(samples.formatDecimalValue1e7, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimalValue100000e7);
  assert.equal(formatDecimal(samples.formatDecimalInfinity, samples.formatDecimalSecond, scientific), samples.expectedFormatDecimal3);
});

test(messages.logText("test.settings.regional.money"), () => {
  const samples = testData.regionalMoney;
  const preferences = { ...DEFAULT_REGIONAL, moneyUnit: samples.moneyUnit, moneyPrecision: samples.moneyPrecision };
  assert.deepEqual(formatMoney(samples.formatMoney, samples.formatMoneySecond, samples.formatMoneyThird, preferences), samples.expectedFormatMoney());
  assert.equal(formatMoney(samples.formatMoneyValue10000, samples.formatMoneySecond, samples.formatMoneyThird, preferences).amount, samples.expectedAmount);
  assert.equal(formatMoney(samples.formatMoneyValue1000000, samples.formatMoneySecond, samples.formatMoneyThird, preferences).amount, samples.expectedAmount2);
  assert.deepEqual(formatMoney(samples.formatMoney2, samples.formatMoneySecondUSD, samples.formatMoneyThird, preferences), samples.expectedFormatMoneyAmountUnit());
  const symbol = { ...preferences, currencyFormat: samples.currencyFormat };
  assert.match(formatMoney(samples.formatMoneyValue1, samples.formatMoneySecond, samples.formatMoneyThirdJa, symbol).unit, samples.expectedUnit());
  assert.match(formatMoney(samples.formatMoneyValue1, samples.formatMoneySecondCNY, samples.formatMoneyThirdJa, symbol).unit, samples.expectedUnit2());
  assert.match(formatMoney(samples.formatMoneyValue1, samples.formatMoneySecondUSD, samples.formatMoneyThird, { ...preferences, currencyFormat: samples.currencyFormatName }).unit, samples.expectedUnit3());
});
