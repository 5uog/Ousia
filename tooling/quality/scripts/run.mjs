/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { QUALITY_LOG_PATH, QUALITY_REPORT } from "../config/paths.mjs";

const argv = process.argv.slice(2);
const label = (argv[0] ?? QUALITY_REPORT.fallbackRunLabel).replace(/[^a-z0-9-]/giu, "-");
const runId = `${new Date().toISOString().replace(/[:.]/gu, "-")}-${label}-${process.pid}`;
const directory = join(PROJECT_ROOT, QUALITY_LOG_PATH, runId);
const failureLog = join(directory, QUALITY_REPORT.initializationLog);

try {
  mkdirSync(directory, { recursive: true });
  const { runGate } = await import("../src/runner.mjs");
  process.exitCode = runGate(argv, directory);
} catch (error) {
  try {
    writeFileSync(failureLog, `${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  } catch {
    // The log destination itself is unavailable; do not disclose the exception on the terminal.
  }
  console.error(failureLog);
  process.exitCode = 1;
}
