/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER, WORKER_ERRORS } from "../config/runtime/contract";
import type { CalculationInput, CalculationResult, WorkerErrorCode, WorkerProgress } from "../config/runtime/contract";
import { isCalculationResult, isWorkerProgress } from "../config/runtime/validation";
import { ApplicationFailure } from "../config/shared/messages/failure";

export type WorkerEvent = {
  kind: "progress";
  value: WorkerProgress
} | {
  kind: "result";
  value: CalculationResult
} | {
  kind: "error";
  code: WorkerErrorCode
};
function invalid(): never {
  throw new ApplicationFailure({ id: "error.runtime.protocol" });
}
export function encodeRequest(id: string, input: CalculationInput): string {
  const fields = input.kind === "reference" ? [] : input.kind === "add" ? [input.currency, input.amount, input.otherCurrency, input.otherAmount] : [input.currency, input.amount, input.quantity, String(input.scale), input.rounding];
  return `${JSON.stringify([WORKER.protocolVersion, id, input.kind, ...fields])}\n`;
}
export function decodeEvent(line: string, requestId: string, input: CalculationInput): WorkerEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch {
    invalid();
  }
  if (!Array.isArray(parsed) || !parsed.every((value): value is string => typeof value === "string")) invalid();
  const [version, id, kind, ...values] = parsed as string[];
  if (version !== WORKER.protocolVersion || id !== requestId) invalid();
  if (kind === "error" && values.length === 1) {
    const code = WORKER_ERRORS.find((value) => value === values[0]);
    if (code) return { kind, code };
  }
  if (kind === "progress" && values.length === 3) {
    const [processed, total, stage] = values;
    if (!processed || !/^(?:0|[1-9][0-9]*)$/u.test(processed) || (total !== "unknown" && (!total || !/^[1-9][0-9]*$/u.test(total)))) invalid();
    const value = { processed: Number(processed), total: total === "unknown" ? null : Number(total), stage };
    if (isWorkerProgress(value)) return { kind, value };
  }
  if (kind === "result" && values.length === 3) {
    const [type, first, second] = values;
    const value = type === "money" ? { kind: type, currency: first, amount: second } : { kind: type, expectedPrice: first, thirdPeriodVariance: second };
    if (isCalculationResult(value) && (input.kind === "reference" ? value.kind === "reference" : value.kind === "money" && value.currency === input.currency)) return { kind, value };
  }
  return invalid();
}
