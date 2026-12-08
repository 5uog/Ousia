/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SCENARIO, MODE } from "../../../config/contract.mjs";
import { BROKER } from "../../../config/native-broker.mjs";
import { resolveNativeCoverage } from "../coverage.mjs";

/** @param {{mode: string, condition: string}} entry @param {boolean} fallback */
export function rawCapturePolicy(entry, fallback) {
  if (entry.mode !== MODE.detailed) return "not-requested";
  if (BROKER.rawConditions.includes(entry.condition)) return "configured";
  return fallback ? "fallback" : "not-requested";
}

/** @param {{name: string, condition: string, mode: string}} entry @param {any} initial @param {any} result */
export function rawFallbackTrigger(entry, initial, result) {
  if (entry.name === SCENARIO.idle || entry.name === SCENARIO.pixels || initial.native === "not-requested") return null;
  const coverage = resolveNativeCoverage(initial, result, true);
  if (coverage.native === "captured-unverified") return null;
  return { condition: entry.condition, mode: entry.mode, native: coverage.native, reason: coverage.reason };
}
