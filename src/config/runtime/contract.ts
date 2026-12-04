/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import protocol from "./data/protocol.json";
import layout from "./data/layout.json";

export const WORKER = Object.freeze({ ...protocol, ...layout });
export const ROUNDING_MODES = ["half_even", "toward_zero", "floor", "ceiling"] as const;
export type Rounding = (typeof ROUNDING_MODES)[number];
export const PROJECTION = Object.freeze({ minimumMonths: 1, maximumMonths: 1200, legacyCheckpointInterval: 12, maximumScale: 18, maximumRateScale: 16 });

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

export const WORKER_ERRORS = ["malformed", "version", "unknown_operation", "invalid_decimal", "overflow", "currency_mismatch", "non_finite", "reference_mismatch"] as const;
export type WorkerErrorCode = (typeof WORKER_ERRORS)[number];
