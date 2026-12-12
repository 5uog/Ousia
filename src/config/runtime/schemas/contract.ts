/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ROUNDING_MODES, WORKER_ERRORS, WORKER_KIND } from "../../../constants/worker";

export type Rounding = (typeof ROUNDING_MODES)[number];

export type ProjectionInput = Readonly<{
  kind: typeof WORKER_KIND.projection;
  currency: string;
  initial: string;
  contribution: string;
  monthlyRate: string;
  months: number;
  scale: number
}>;

export type ProjectionResult = Readonly<{
  kind: typeof WORKER_KIND.projection;
  currency: string;
  contributed: string;
  gain: string;
  points: readonly Readonly<{
    month: number;
    amount: string
  }>[]
}>;

export type CalculationInput = Readonly<{
  kind: typeof WORKER_KIND.add;
  currency: string;
  amount: string;
  otherCurrency: string;
  otherAmount: string
}> | Readonly<{
  kind: typeof WORKER_KIND.multiply;
  currency: string;
  amount: string;
  quantity: string;
  scale: number;
  rounding: Rounding
}> | Readonly<{
  kind: typeof WORKER_KIND.reference
}> | ProjectionInput;

export type CalculationResult = Readonly<{
  kind: typeof WORKER_KIND.money;
  currency: string;
  amount: string
}> | Readonly<{
  kind: typeof WORKER_KIND.reference;
  expectedPrice: string;
  thirdPeriodVariance: string
}> | ProjectionResult;

export type WorkerProgress = Readonly<{
  processed: number;
  total: number | null;
  stage: typeof WORKER_KIND.calculation
}>;

export type WorkerErrorCode = (typeof WORKER_ERRORS)[number];
