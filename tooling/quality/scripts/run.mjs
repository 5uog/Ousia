/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { qualityRunDirectory } from "../../repository/config/paths.mjs";
import { QUALITY_REPORT } from "../config/paths.mjs";
import { runTerminalSession } from "../../terminal/src/session.mjs";

async function runLoggedGate() {
  const argv = process.argv.slice(2);
  const directory = qualityRunDirectory(argv[0]);
  const failureLog = join(directory, QUALITY_REPORT.initializationLog);

  try {
    mkdirSync(directory, { recursive: true });
    const { runGate } = await import("../src/runner.mjs");
    return runGate(argv, directory);
  } catch (error) {
    try {
      writeFileSync(failureLog, `${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
    } catch {
      // The log destination itself is unavailable; do not disclose the exception on the terminal.
    }
    console.error(failureLog);
    return 1;
  }
}

const sessionStatus = await runTerminalSession();
process.exitCode = sessionStatus ?? await runLoggedGate();
