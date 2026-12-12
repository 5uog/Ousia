/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import { DECIMAL_RADIX, DECIMAL_MAX_WHOLE_DIGITS } from "../../../constants/decimal";
import { DECIMAL, PROJECTION } from "../policy";
import { ROUNDING_MODES, WORKER_FIELDS, WORKER_KIND } from "../../../constants/worker";
import { scaledInteger } from "../../../helpers/decimal-conversion";
import type { CalculationInput, CalculationResult, WorkerProgress } from "./contract";

const decimalPattern = new RegExp(`^-?(?:0|[1-9][0-9]{0,${DECIMAL_MAX_WHOLE_DIGITS - 1}})(?:\\.[0-9]{1,${DECIMAL.maximumScale}})?$`, "u");

export function isDecimal(value: unknown): value is string {
  return typeof value === "string" && decimalPattern.test(value);
}

export function isCurrency(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/u.test(value);
}

function decimalScale(value: string): number {
  return value.split(".")[1]?.length ?? 0;
}

function nonnegativeDecimal(value: unknown): value is string {
  return isDecimal(value) && !value.startsWith("-");
}

export function isCalculationInput(value: unknown): value is CalculationInput {
  if (exactRecord(value, ["kind", "currency", "initial", "contribution", "monthlyRate", "months", "scale"])) {
    return value.kind === WORKER_KIND.projection && isCurrency(value.currency) && isNonnegativeInteger(value.scale) && value.scale >= PROJECTION.minimumScale && value.scale <= PROJECTION.maximumScale && isNonnegativeInteger(value.months) && value.months >= PROJECTION.minimumMonths && value.months <= PROJECTION.maximumMonths && nonnegativeDecimal(value.initial) && decimalScale(value.initial) <= value.scale && nonnegativeDecimal(value.contribution) && decimalScale(value.contribution) <= value.scale && isDecimal(value.monthlyRate) && decimalScale(value.monthlyRate) <= PROJECTION.maximumRateScale && scaledInteger(value.monthlyRate, PROJECTION.maximumRateScale) >= PROJECTION.minimumRatePercent * DECIMAL_RADIX ** BigInt(PROJECTION.maximumRateScale);
  }
  if (exactRecord(value, ["kind"])) return value.kind === WORKER_KIND.reference;
  if (exactRecord(value, ["kind", "currency", "amount", "otherCurrency", "otherAmount"])) return value.kind === WORKER_KIND.add && isCurrency(value.currency) && isDecimal(value.amount) && isCurrency(value.otherCurrency) && isDecimal(value.otherAmount);
  return exactRecord(value, ["kind", "currency", "amount", "quantity", "scale", "rounding"]) && value.kind === WORKER_KIND.multiply && isCurrency(value.currency) && isDecimal(value.amount) && isDecimal(value.quantity) && !value.quantity.startsWith("-") && isNonnegativeInteger(value.scale) && value.scale <= DECIMAL.maximumScale && ROUNDING_MODES.some((mode) => mode === value.rounding);
}

function finitePositive(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/u.test(value) && Number.isFinite(Number(value)) && Number(value) > 0;
}

export function isCalculationResult(value: unknown): value is CalculationResult {
  if (exactRecord(value, ["kind", "currency", "contributed", "gain", "points"])) {
    return value.kind === WORKER_KIND.projection && isCurrency(value.currency) && nonnegativeDecimal(value.contributed) && isDecimal(value.gain) && Array.isArray(value.points) && value.points.length >= WORKER_FIELDS.minimumProjectionPoints && value.points.length <= PROJECTION.maximumMonths + 1 && Array.from(value.points).every((point: unknown) => exactRecord(point, ["month", "amount"]) && isNonnegativeInteger(point.month) && point.month <= PROJECTION.maximumMonths && nonnegativeDecimal(point.amount));
  }
  if (exactRecord(value, ["kind", "currency", "amount"])) return value.kind === WORKER_KIND.money && isCurrency(value.currency) && isDecimal(value.amount);
  return exactRecord(value, ["kind", "expectedPrice", "thirdPeriodVariance"]) && value.kind === WORKER_KIND.reference && finitePositive(value.expectedPrice) && finitePositive(value.thirdPeriodVariance);
}

export function matchesCalculationResult(input: CalculationInput, result: CalculationResult): boolean {
  if (input.kind === WORKER_KIND.reference) return result.kind === WORKER_KIND.reference;
  if (input.kind !== WORKER_KIND.projection) return result.kind === WORKER_KIND.money && result.currency === input.currency;
  if (result.kind !== WORKER_KIND.projection || result.currency !== input.currency) return false;

  const { points, contributed, gain } = result;
  const interval = points.length === input.months + 1 ? 1 : PROJECTION.legacyCheckpointInterval;
  const months = Array.from({ length: Math.ceil(input.months / interval) + 1 }, (_, index) => Math.min(index * interval, input.months));

  const first = points[0], last = points.at(-1);
  if (!first || !last || points.length !== months.length || months.some((month, index) => {
    const point = points[index];
    return !point || point.month !== month || decimalScale(point.amount) !== input.scale;
  }) || decimalScale(contributed) !== input.scale || decimalScale(gain) !== input.scale) return false;

  const principal = scaledInteger(input.initial, input.scale), deposits = scaledInteger(input.contribution, input.scale) * BigInt(input.months);
  return scaledInteger(first.amount, input.scale) === principal && scaledInteger(contributed, input.scale) === principal + deposits && scaledInteger(last.amount, input.scale) - scaledInteger(contributed, input.scale) === scaledInteger(gain, input.scale);
}

export function isWorkerProgress(value: unknown): value is WorkerProgress {
  return exactRecord(value, ["processed", "total", "stage"]) && isNonnegativeInteger(value.processed) && (value.total === null || (isNonnegativeInteger(value.total) && value.total > 0 && value.processed <= value.total)) && value.stage === WORKER_KIND.calculation;
}
