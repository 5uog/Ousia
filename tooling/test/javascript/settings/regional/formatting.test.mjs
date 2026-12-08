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

const root = compileSources(["config", "ui/client/regional"]);
const load = createRequire(import.meta.url);
const { formatDecimal } = load(join(root, "src/ui/client/regional/decimal-format.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));

test(messages.logText("test.settings.regional.decimal-display"), () => {
  const cases = [
    ["0", "0"],
    ["0.000", "0.000"],
    ["1234567.0001", "1,234,567.0001"],
    ["-1234567.0001", "−1,234,567.0001"],
    ["-0.000000000000000001", "−0.000000000000000001"],
    ["900719925474099312345678901234567890.123456789012345678", "900,719,925,474,099,312,345,678,901,234,567,890.123456789012345678"]
  ];

  for (const language of LANGUAGES) {
    for (const [value, expected] of cases) assert.equal(formatDecimal(value, language), expected);
  }
});

const { DEFAULT_REGIONAL } = load(join(root, "src/config/settings/regional/preferences.js"));
const { formatTimestamp } = load(join(root, "src/ui/client/regional/datetime.js"));
const { formatMoney } = load(join(root, "src/ui/client/regional/money-format.js"));

test(messages.logText("test.settings.regional.datetime"), () => {
  const preferences = { ...DEFAULT_REGIONAL, dateFormat: "iso", timeFormat: "h24", timeZone: "UTC" };
  const timestamp = "2026-12-31T23:45:01Z";
  assert.equal(formatTimestamp(timestamp, "en", preferences), "2026-12-31 23:45:01");
  assert.equal(formatTimestamp(timestamp, "ja", { ...preferences, dateFormat: "slash", timeZone: "Asia/Tokyo" }), "2027/01/01 08:45:01");
  assert.match(formatTimestamp(timestamp, "en", { ...preferences, timeFormat: "h12" }), /2026-12-31 11:45:01\sPM/u);
  const eastern = { ...preferences, timeZone: "America/New_York" };
  assert.match(formatTimestamp("2026-03-08T06:59:59Z", "en", eastern), /2026-03-08 0?1:59:59/u);
  assert.match(formatTimestamp("2026-03-08T07:00:00Z", "en", eastern), /2026-03-08 0?3:00:00/u);
  assert.equal(formatTimestamp("invalid", "en", preferences), "—");
});

test(messages.logText("test.settings.regional.numeric"), () => {
  assert.equal(formatDecimal("1234567.89", "en", { ...DEFAULT_REGIONAL, grouping: "space" }), "1 234 567.89");
  assert.equal(formatDecimal("1234567.89", "ja", { ...DEFAULT_REGIONAL, grouping: "none" }), "1234567.89");
  assert.equal(formatDecimal("1.005", "en", DEFAULT_REGIONAL, "2"), "1.00");
  assert.equal(formatDecimal("1.015", "en", DEFAULT_REGIONAL, "2"), "1.02");
  assert.equal(formatDecimal("-0.001", "en", { ...DEFAULT_REGIONAL, zeroFormat: "dash" }, "2"), "–");
  assert.equal(formatDecimal(null, "en", { ...DEFAULT_REGIONAL, zeroFormat: "dash" }), "—");
  assert.equal(formatDecimal("-123.45", "en", { ...DEFAULT_REGIONAL, negativeFormat: "parentheses" }), "(123.45)");
  assert.equal(formatDecimal("-123.45", "ja", { ...DEFAULT_REGIONAL, negativeFormat: "triangle" }), "△123.45");
  assert.equal(formatDecimal("123.45", "en", { ...DEFAULT_REGIONAL, positiveSign: "shown" }), "+123.45");
  assert.equal(formatDecimal("0", "en", { ...DEFAULT_REGIONAL, positiveSign: "shown", zeroFormat: "fixed" }), "0.00");
  assert.equal(formatDecimal("0.000", "en", { ...DEFAULT_REGIONAL, zeroFormat: "integer" }), "0");
  assert.equal(formatDecimal("0.123456", "en", DEFAULT_REGIONAL, "3"), "0.123");
  const scientific = { ...DEFAULT_REGIONAL, scientific: "auto" };
  assert.equal(formatDecimal("1000000000", "en", scientific), "1.00000e9");
  assert.equal(formatDecimal("999999999", "en", scientific), "999,999,999");
  assert.equal(formatDecimal("0.0000001", "en", scientific), "1.00000e-7");
  assert.equal(formatDecimal("0.000001", "en", scientific), "0.000001");
  assert.equal(formatDecimal("9999995000", "en", scientific), "1.00000e10");
  assert.equal(formatDecimal("1e-7", "en", scientific), "1.00000e-7");
  assert.equal(formatDecimal("Infinity", "en", scientific), "—");
});

test(messages.logText("test.settings.regional.money"), () => {
  const preferences = { ...DEFAULT_REGIONAL, moneyUnit: "auto", moneyPrecision: "2" };
  assert.deepEqual(formatMoney("9999", "JPY", "en", preferences), { amount: "9,999.00", unit: "JPY" });
  assert.equal(formatMoney("10000", "JPY", "en", preferences).amount, "1.00");
  assert.equal(formatMoney("-1000000", "JPY", "en", preferences).amount, "−1.00");
  assert.deepEqual(formatMoney("1000000", "USD", "en", preferences), { amount: "1,000,000.00", unit: "USD" });
  const symbol = { ...preferences, currencyFormat: "symbol" };
  assert.match(formatMoney("1", "JPY", "ja", symbol).unit, /JPY/u);
  assert.match(formatMoney("1", "CNY", "ja", symbol).unit, /CNY/u);
  assert.match(formatMoney("1", "USD", "en", { ...preferences, currencyFormat: "name" }).unit, /USD/u);
});
