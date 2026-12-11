/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PERCENT_FACTOR } from "../../shared/units";

export const DEFAULT_ANNUAL_RETURN = 0.05;
const MONTHS_PER_YEAR = 12;
const RATE_DECIMAL_PLACES = 8;

export const PROJECTION_DEFAULT_MONTHLY_RATE = (Math.expm1(Math.log1p(DEFAULT_ANNUAL_RETURN) / MONTHS_PER_YEAR) * PERCENT_FACTOR).toFixed(RATE_DECIMAL_PLACES);
export const INVALID_PROJECTION_INTEGER = -1;
export const PROJECTION_DEFAULTS = Object.freeze({ currency: "JPY", initial: "0", contribution: "0", months: 360, scale: 0 });
