/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, openSync, closeSync, readSync, rmSync, writeFileSync, writeSync } from "node:fs";
import { join } from "node:path";
import { absolute } from "../../repository/src/paths.mjs";
import { executeCommand, CommandLaunchError, reportRepositoryCommand } from "../../repository/src/commands.mjs";
import { CURRENT_STAGE, STAGE_NUMBER_WIDTH } from "../../repository/config/stage.mjs";
import { COMMAND_LOG } from "../../repository/config/logging.mjs";
import { commandRunLabel } from "../../repository/src/logging/run-directory.mjs";
import { QUALITY_REPORT } from "../config/report.mjs";
import { GATES } from "../config/gates.mjs";
import { sectionBoundary } from "../../terminal/src/render.mjs";
import messages from "../../messages/src/catalog.cjs";
import languageConfig from "../../messages/config/language.cjs";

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

function runStep(step, directory, forwarded, aggregate, showOutput) {
  const { name, target, requiredFrom } = step;
  const path = join(directory, `${commandRunLabel(name)}${COMMAND_LOG.extension}`);

  if (target && !existsSync(absolute(target))) {
    if (CURRENT_STAGE < requiredFrom) {
      console.log(messages.logText("tooling.quality.step_deferred", name, String(requiredFrom).padStart(STAGE_NUMBER_WIDTH, "0"), target));
      return { name, status: "deferred", target, requiredFrom, exitCode: null, signal: null };
    }

    writeFileSync(path, `${messages.errorText("tooling.requirement", target)}\n`);
    console.log(messages.logText("tooling.quality.step_failed", name, path));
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
  if (status === "failed") console.log(messages.logText("tooling.quality.step_failed", name, path));
  else if (!showOutput) console.log(messages.logText("tooling.quality.step_passed", name));

  return { name, status, exitCode, signal, ...(diagnostic ? { error: diagnostic } : {}), log: path };
}

export function runGate(argv, directory) {
  const { args, language, errors } = languageConfig.parseLanguageOptions(argv);
  if (errors.length) throw new Error(errors.map(({ code, values }) => messages.formatExportDiagnostic(code, values, language)).join("\n"));

  process.env[languageConfig.LANGUAGE_ENVIRONMENT] = language;
  const [gate, ...forwarded] = args;

  if (!Object.hasOwn(GATES, gate)) throw new RangeError(messages.errorText("tooling.invalid", gate));

  const steps = GATES[gate];
  const aggregate = steps.length !== 1 || steps[0].name !== gate;
  const showOutput = !aggregate || gate === "format";

  if (aggregate && forwarded.length) throw new RangeError(messages.errorText("tooling.invalid", forwarded.join(" ")));

  const results = [];
  const report = join(directory, QUALITY_REPORT.summary);
  const counts = { passed: 0, failed: 0, deferred: 0, total: GATES[gate].length };

  function saveReport(complete = false) {
    const remaining = gate === "format" ? { remaining: steps.slice(results.length).map(({ name }) => name) } : {};
    writeFileSync(report, `${JSON.stringify({ gate, stage: CURRENT_STAGE, complete, ...counts, results, ...remaining }, null, QUALITY_REPORT.indentation)}\n`);
  }

  saveReport();

  for (const step of steps) {
    if (aggregate) reportRepositoryCommand(step.name);

    const result = runStep(step, directory, forwarded, aggregate, showOutput);
    results.push(result);
    counts[result.status]++;
    saveReport();

    if (gate === "format" && result.status === "failed") break;
  }

  saveReport(results.length === steps.length);

  if (!showOutput) {
    sectionBoundary();
    console.log(messages.logText("tooling.quality.summary", gate, counts.passed, counts.failed, counts.deferred, counts.total));
    console.log(messages.logText("tooling.quality.report", report));
  } else if (counts.failed > 0) {
    if (gate === "format" && results.length < steps.length) console.log(messages.logText("tooling.format.remaining", steps.length - results.length));

    console.log(messages.logText("tooling.quality.report", report));
  }

  if (counts.failed === 0) return 0;
  return aggregate ? 1 : results[0].exitCode ?? 1;
}
