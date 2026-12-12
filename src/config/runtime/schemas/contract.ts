/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ROUNDING_MODES, WORKER_ERRORS } from "../../../constants/worker";

export type Rounding = (typeof ROUNDING_MODES)[number];

export type ProjectionInput = Readonly<{
  kind: "projection";
  currency: string;
  initial: string;
  contribution: string;
  monthlyRate: string;
  months: number;
  scale: number
}>;

export type ProjectionResult = Readonly<{
  kind: "projection";
  currency: string;
  contributed: string;
  gain: string;
  points: readonly Readonly<{
    month: number;
    amount: string
  }>[]
}>;

export type CalculationInput = Readonly<{
  kind: "add";
  currency: string;
  amount: string;
  otherCurrency: string;
  otherAmount: string
}> | Readonly<{
  kind: "multiply";
  currency: string;
  amount: string;
  quantity: string;
  scale: number;
  rounding: Rounding
}> | Readonly<{
  kind: "reference"
}> | ProjectionInput;

export type CalculationResult = Readonly<{
  kind: "money";
  currency: string;
  amount: string
}> | Readonly<{
  kind: "reference";
  expectedPrice: string;
  thirdPeriodVariance: string
}> | ProjectionResult;

export type WorkerProgress = Readonly<{
  processed: number;
  total: number | null;
  stage: "calculation"
}>;

export type WorkerErrorCode = (typeof WORKER_ERRORS)[number];
