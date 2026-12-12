/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { commandRunDirectory, commandRunLabel } from "../../../shared/repository/execution/run-directory.mjs";
import { displayProjectPath } from "../../../shared/repository/filesystem/paths.mjs";
import { QUALITY_REPORT } from "../config/report.mjs";
import { PROJECT_ROOT } from "../../../shared/repository/config/paths.mjs";
import { runTerminalSession } from "../../../shared/terminal/session.mjs";
import messages from "../../../shared/messages/catalog.cjs";

async function runLoggedGate() {
  const argv = process.argv.slice(2);
  const directory = commandRunDirectory(argv[0]);
  const failureLog = join(directory, QUALITY_REPORT.initializationLog);

  try {
    mkdirSync(directory, { recursive: true });
    const { runGate } = await import("../gates/runner.mjs");
    return runGate(argv, directory);
  } catch (error) {
    const label = commandRunLabel(argv[0]);
    try {
      writeFileSync(failureLog, `${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      console.error(messages.logText("tooling.quality.step_failed", label, displayProjectPath(failureLog)));
    } catch {
      console.error(messages.errorText("tooling.command.log_unavailable", label, displayProjectPath(failureLog)));
    }
    return 1;
  }
}

const sessionStatus = await runTerminalSession(PROJECT_ROOT);

if (sessionStatus === null) process.exitCode = await runLoggedGate();
else process.exitCode = sessionStatus;
