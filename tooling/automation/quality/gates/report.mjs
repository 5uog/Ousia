/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CURRENT_STAGE } from "../../../shared/repository/config/stage.mjs";
import { QUALITY_REPORT } from "../config/report.mjs";

export function createGateReport(gate, steps, directory) {
  const results = [];
  const path = join(directory, QUALITY_REPORT.summary);

  function save(complete = false) {
    const counts = { passed: 0, failed: 0, deferred: 0, total: steps.length };
    for (const result of results) counts[result.status]++;

    const remaining = gate === "format" ? { remaining: steps.slice(results.length).map(({ name }) => name) } : {};
    const snapshot = { gate, stage: CURRENT_STAGE, complete, ...counts, results, ...remaining };
    writeFileSync(path, `${JSON.stringify(snapshot, null, QUALITY_REPORT.indentation)}\n`);
    return snapshot;
  }

  save();

  return {
    path,
    record(result) {
      results.push(result);
      save();
    },
    finish: () => save(results.length === steps.length)
  };
}
