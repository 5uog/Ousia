/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const DEFAULT_ANNUAL_RETURN = 0.05;
const MONTHS_PER_YEAR = 12;
export const PERCENT_FACTOR = 100;
const RATE_DECIMAL_PLACES = 8;

export const PROJECTION_DEFAULT_MONTHLY_RATE = (Math.expm1(Math.log1p(DEFAULT_ANNUAL_RETURN) / MONTHS_PER_YEAR) * PERCENT_FACTOR).toFixed(RATE_DECIMAL_PLACES);
export const INVALID_PROJECTION_INTEGER = -1;
export const PROJECTION_DEFAULTS = Object.freeze({ currency: "JPY", initial: "0", contribution: "0", months: 360, scale: 0 });

const width = 1000;
const height = 220;
const verticalInset = 10;

export const PROJECTION_CHART = Object.freeze({ width, height, top: verticalInset, bottom: height - verticalInset, plotHeight: height - 2 * verticalInset, midpoint: height / 2, tickPrecision: 1, emptyMaximum: 1 });

export function gainTone(value: string): "positive" | "negative" | "neutral" {
  if (/^-?0(?:\.0+)?$/u.test(value)) return "neutral";
  return value.startsWith("-") ? "negative" : "positive";
}
