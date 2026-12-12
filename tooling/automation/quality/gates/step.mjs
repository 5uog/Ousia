/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, openSync, closeSync, readSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { absolute, displayProjectPath } from "../../../shared/repository/filesystem/paths.mjs";
import { executeCommand, CommandLaunchError } from "../../../shared/repository/execution/commands.mjs";
import { CURRENT_STAGE, STAGE_NUMBER_WIDTH } from "../../../shared/repository/config/stage.mjs";
import { COMMAND_LOG } from "../../../shared/repository/config/logging.mjs";
import { commandRunLabel } from "../../../shared/repository/execution/run-directory.mjs";
import { QUALITY_REPORT } from "../config/report.mjs";
import messages from "../../../shared/messages/catalog.cjs";

/** @param {number} source @param {number} destination @param {boolean} visible */
function copyOutput(source, destination, visible) {
  const buffer = Buffer.alloc(QUALITY_REPORT.outputBufferBytes);
  let position = 0;

  for (;;) {
    const count = readSync(source, buffer, 0, buffer.length, position);
    if (count === 0) break;

    const chunk = buffer.subarray(0, count);
    writeFileSync(destination, chunk);
    if (visible) process.stdout.write(Buffer.from(chunk));
    position += count;
  }
}

export function runStep(step, directory, forwarded, aggregate, showOutput) {
  const { name, target, requiredFrom } = step;
  const path = join(directory, `${commandRunLabel(name)}${COMMAND_LOG.extension}`);

  if (target && !existsSync(absolute(target))) {
    if (CURRENT_STAGE < requiredFrom) {
      console.log(messages.logText("tooling.quality.step_deferred", name, String(requiredFrom).padStart(STAGE_NUMBER_WIDTH, "0"), target));
      return { name, status: "deferred", target, requiredFrom, exitCode: null, signal: null };
    }

    writeFileSync(path, `${messages.errorText("tooling.requirement", target)}\n`);
    console.log(messages.logText("tooling.quality.step_failed", name, displayProjectPath(path)));
    return { name, status: "failed", target, requiredFrom, exitCode: null, signal: null, log: path };
  }

  const fd = openSync(path, "w");
  const stdoutPath = `${path}${QUALITY_REPORT.stdoutSuffix}`;
  let stdout;
  let exitCode = null;
  let signal = null;
  let diagnostic;

  try {
    if (showOutput) stdout = openSync(stdoutPath, "w+");

    exitCode = executeCommand(name, forwarded, {
      stdio: ["ignore", stdout ?? fd, fd]
    }, aggregate, (args) => writeSync(fd, `${JSON.stringify(args)}\n`));
  } catch (error) {
    diagnostic = error instanceof Error ? error.message : String(error);
    if (error instanceof CommandLaunchError) signal = error.signal;

    writeSync(fd, `${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
  } finally {
    try {
      if (stdout !== undefined) copyOutput(stdout, fd, exitCode === 0);
    } finally {
      closeSync(fd);

      if (stdout !== undefined) {
        closeSync(stdout);
        rmSync(stdoutPath, { force: true });
      }
    }
  }

  const status = exitCode === 0 ? "passed" : "failed";
  if (status === "failed") console.log(messages.logText("tooling.quality.step_failed", name, displayProjectPath(path)));
  else if (!showOutput) console.log(messages.logText("tooling.quality.step_passed", name));

  return { name, status, exitCode, signal, ...(diagnostic ? { error: diagnostic } : {}), log: path };
}
