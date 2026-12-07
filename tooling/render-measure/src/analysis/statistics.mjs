/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { ANALYSIS } from "../../config/analysis.mjs";

/** @param {number[]} values */
export function statistics(values) {
  const sorted = values.filter(Number.isFinite).sort((a, b) => a - b);
  const n = sorted.length;
  if (!n) return { n: 0, missing: values.length, mean: null, median: null, sampleStandardDeviation: null, percentiles: null, max: null };

  const mean = sorted.reduce((sum, value) => sum + value, 0) / n;
  const quantile = (p) => {
    const rank = (n - 1) * p;
    const lower = Math.floor(rank), upper = Math.ceil(rank);
    return sorted[lower] + (sorted[upper] - sorted[lower]) * (rank - lower);
  };
  return { n, missing: values.length - n, mean, median: quantile(0.5), sampleStandardDeviation: n > 1 ? Math.sqrt(sorted.reduce((sum, value) => sum + (value - mean) ** 2, 0) / (n - 1)) : null, quantileMethod: "Hyndman-Fan type 7", percentiles: Object.fromEntries(ANALYSIS.percentiles.map((p) => [
    String(p),
    { value: quantile(p), expectedUpperTailCount: n * (1 - p), tailCountSufficient: n * (1 - p) >= ANALYSIS.percentileTailMinimum }
  ])), max: sorted[n - 1] };
}
