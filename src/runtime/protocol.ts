/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER_VERSION, WORKER_ERRORS, WORKER_FIELDS, WORKER_KIND } from "../constants/worker";
import type { CalculationInput, CalculationResult, WorkerErrorCode, WorkerProgress } from "../config/runtime/schemas/contract";
import { isCalculationResult, isWorkerProgress, matchesCalculationResult } from "../config/runtime/schemas/validation";
import { ApplicationFailure, diagnosticOf, safeDiagnostic } from "../config/shared/messages/failure";

export type WorkerEvent = {
  kind: typeof WORKER_KIND.progress;
  value: WorkerProgress
} | {
  kind: typeof WORKER_KIND.result;
  value: CalculationResult
} | {
  kind: typeof WORKER_KIND.error;
  code: WorkerErrorCode
};

function invalid(detail?: string): never {
  throw new ApplicationFailure({ id: "error.runtime.protocol" }, detail);
}

export function encodeRequest(id: string, input: CalculationInput): string {
  const fields = input.kind === WORKER_KIND.projection ? [input.currency, input.initial, input.contribution, input.monthlyRate, String(input.months), String(input.scale)] : input.kind === WORKER_KIND.reference ? [] : input.kind === WORKER_KIND.add ? [input.currency, input.amount, input.otherCurrency, input.otherAmount] : [input.currency, input.amount, input.quantity, String(input.scale), input.rounding];
  return `${JSON.stringify([WORKER_VERSION, id, input.kind, ...fields])}\n`;
}

export function decodeEvent(line: string, requestId: string, input: CalculationInput): WorkerEvent {
  let parsed: unknown;
  try {
    parsed = JSON.parse(line);
  } catch (error) {
    invalid(safeDiagnostic(diagnosticOf(error)));
  }

  if (!Array.isArray(parsed) || !parsed.every((value): value is string => typeof value === "string")) invalid();
  const [version, id, kind, ...values] = parsed as string[];
  if (version !== WORKER_VERSION || id !== requestId) invalid();

  if (kind === WORKER_KIND.error && values.length === WORKER_FIELDS.error) {
    const code = WORKER_ERRORS.find((value) => value === values[0]);
    if (code) return { kind, code };
  }

  if (kind === WORKER_KIND.progress && values.length === WORKER_FIELDS.progress) {
    const [processed, total, stage] = values;
    if (!processed || !/^(?:0|[1-9][0-9]*)$/u.test(processed) || (total !== "unknown" && (!total || !/^[1-9][0-9]*$/u.test(total)))) invalid();

    const value = { processed: Number(processed), total: total === "unknown" ? null : Number(total), stage };
    if (isWorkerProgress(value) && (input.kind !== WORKER_KIND.projection || value.total === input.months)) return { kind, value };
  }

  if (kind === WORKER_KIND.result && values[0] === WORKER_KIND.projection && values.length >= WORKER_FIELDS.projectionHeader + WORKER_FIELDS.minimumProjectionPoints * WORKER_FIELDS.projectionPoint && (values.length - WORKER_FIELDS.projectionHeader) % WORKER_FIELDS.projectionPoint === 0) {
    const [, currency, contributed, gain, ...series] = values;
    const points = [];

    for (let index = 0; index < series.length; index += WORKER_FIELDS.projectionPoint) {
      const month = series[index];
      if (month === undefined || !/^(?:0|[1-9][0-9]*)$/u.test(month)) invalid();
      points.push({ month: Number(month), amount: series[index + 1] });
    }

    const value = { kind: WORKER_KIND.projection, currency, contributed, gain, points };
    if (isCalculationResult(value) && matchesCalculationResult(input, value)) return { kind, value };
    return invalid();
  }

  if (kind === WORKER_KIND.result && values.length === WORKER_FIELDS.scalarResult) {
    const [type, first, second] = values;
    const value = type === WORKER_KIND.money ? { kind: type, currency: first, amount: second } : { kind: type, expectedPrice: first, thirdPeriodVariance: second };
    if (isCalculationResult(value) && matchesCalculationResult(input, value)) return { kind, value };
  }

  return invalid();
}
