/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UI_TARGETS } from "../navigation/navigation";

import { PROJECTION } from "../../runtime/contract";

import { PERCENT_FACTOR } from "../../../constants/units";

export const DEFAULT_ANNUAL_RETURN = 0.05;
const MONTHS_PER_YEAR = 12;
const RATE_DECIMAL_PLACES = 8;

export const PROJECTION_DEFAULT_MONTHLY_RATE = (Math.expm1(Math.log1p(DEFAULT_ANNUAL_RETURN) / MONTHS_PER_YEAR) * PERCENT_FACTOR).toFixed(RATE_DECIMAL_PLACES);
export const INVALID_PROJECTION_INTEGER = -1;
export const PROJECTION_DEFAULTS = Object.freeze({ currency: "JPY", initial: "0", contribution: "0", months: 360, scale: 0 });

const DECIMAL_INPUT = { type: "text", inputMode: "decimal" } as const;
export const PROJECTION_FIELD_INPUTS = {
  [UI_TARGETS.projectionInitial]: DECIMAL_INPUT,
  [UI_TARGETS.projectionContribution]: DECIMAL_INPUT,
  [UI_TARGETS.projectionRate]: DECIMAL_INPUT,
  [UI_TARGETS.projectionCurrency]: { type: "text", inputMode: "text" },
  [UI_TARGETS.projectionMonths]: { type: "number", inputMode: "numeric", min: PROJECTION.minimumMonths, max: PROJECTION.maximumMonths, step: PROJECTION.inputStep },
  [UI_TARGETS.projectionScale]: { type: "number", inputMode: "numeric", min: PROJECTION.minimumScale, max: PROJECTION.maximumScale, step: PROJECTION.inputStep }
} as const;
