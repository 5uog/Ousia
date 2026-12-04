/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord, isNonnegativeInteger } from "../shared/validation";
import { ROUNDING_MODES } from "./contract";
import type { CalculationInput, CalculationResult, WorkerProgress } from "./contract";

export function isDecimal(value: unknown): value is string {
  return typeof value === "string" && /^-?(?:0|[1-9][0-9]{0,38})(?:\.[0-9]{1,18})?$/u.test(value);
}
export function isCurrency(value: unknown): value is string {
  return typeof value === "string" && /^[A-Z]{3}$/u.test(value);
}
export function isCalculationInput(value: unknown): value is CalculationInput {
  if (exactRecord(value, ["kind"])) return value.kind === "reference";
  if (exactRecord(value, ["kind", "currency", "amount", "otherCurrency", "otherAmount"])) return value.kind === "add" && isCurrency(value.currency) && isDecimal(value.amount) && isCurrency(value.otherCurrency) && isDecimal(value.otherAmount);
  return exactRecord(value, ["kind", "currency", "amount", "quantity", "scale", "rounding"]) && value.kind === "multiply" && isCurrency(value.currency) && isDecimal(value.amount) && isDecimal(value.quantity) && !value.quantity.startsWith("-") && isNonnegativeInteger(value.scale) && value.scale <= 18 && ROUNDING_MODES.some((mode) => mode === value.rounding);
}
function finitePositive(value: unknown): value is string {
  return typeof value === "string" && /^[0-9]+(?:\.[0-9]+)?(?:[eE][+-]?[0-9]+)?$/u.test(value) && Number.isFinite(Number(value)) && Number(value) > 0;
}
export function isCalculationResult(value: unknown): value is CalculationResult {
  if (exactRecord(value, ["kind", "currency", "amount"])) return value.kind === "money" && isCurrency(value.currency) && isDecimal(value.amount);
  return exactRecord(value, ["kind", "expectedPrice", "thirdPeriodVariance"]) && value.kind === "reference" && finitePositive(value.expectedPrice) && finitePositive(value.thirdPeriodVariance);
}
export function isWorkerProgress(value: unknown): value is WorkerProgress {
  return exactRecord(value, ["processed", "total", "stage"]) && isNonnegativeInteger(value.processed) && (value.total === null || (isNonnegativeInteger(value.total) && value.total > 0 && value.processed <= value.total)) && value.stage === "calculation";
}
