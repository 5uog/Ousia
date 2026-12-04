/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { mkdirSync, existsSync, openSync, closeSync, writeFileSync, writeSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { PROJECT_ROOT } from "../../repository/config/paths.mjs";
import { QUALITY_LOG_PATH } from "../config/paths.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { CURRENT_STAGE } from "../../repository/config/stage.mjs";
import { GATES } from "../config/gates.mjs";

const require = createRequire(import.meta.url);
const { errorText, logText } = require("../../messages/src/catalog.cjs");

function reportFailure(name, path) {
  console.error(logText("tooling.quality.step_failed", name, path));
  process.stderr.write(readFileSync(path));
}

function runStep(step, directory, npm) {
  const { name, target, requiredFrom } = step;
  const path = join(directory, `${name.replaceAll(":", "-")}.log`);

  if (target && !existsSync(absolute(target))) {
    if (CURRENT_STAGE < requiredFrom) {
      console.log(logText("tooling.quality.step_deferred", name, String(requiredFrom).padStart(4, "0"), target));
      return { name, status: "deferred", target, requiredFrom };
    }

    writeFileSync(path, `${errorText("tooling.requirement", target)}\n`);
    reportFailure(name, path);

    return { name, status: "failed", target, requiredFrom, log: path };
  }

  const fd = openSync(path, "w");
  let result;

  try {
    writeSync(fd, `npm run ${name}\n\n`);
    result = spawnSync(process.execPath, [npm, "run", name], {
      cwd: PROJECT_ROOT,
      stdio: ["ignore", fd, fd],
      windowsHide: true
    });

    if (result.error) writeSync(fd, `${result.error.stack ?? result.error.message}\n`);
  } catch (error) {
    result = { status: null, signal: null, error };
    writeSync(fd, `${error.stack ?? String(error)}\n`);
  } finally {
    closeSync(fd);
  }

  const status = result.status === 0 && !result.error ? "passed" : "failed";

  if (status === "passed") console.log(logText("tooling.quality.step_passed", name));
  else reportFailure(name, path);

  return { name, status, exitCode: result.status, signal: result.signal, ...(result.error ? { error: result.error.message } : {}), log: path };
}

function main() {
  const gate = process.argv[2];
  if (!Object.hasOwn(GATES, gate)) throw new RangeError(errorText("tooling.invalid", gate));

  const npm = process.env.npm_execpath;
  if (!npm) throw new Error(errorText("tooling.requirement", "npm_execpath"));

  const runId = `${new Date().toISOString().replace(/[:.]/gu, "-")}-${gate.replaceAll(":", "-")}-${process.pid}`;
  const directory = join(absolute(QUALITY_LOG_PATH), runId);
  mkdirSync(directory, { recursive: true });

  const results = GATES[gate].map((step) => runStep(step, directory, npm));
  const counts = { passed: 0, failed: 0, deferred: 0, total: results.length };

  for (const result of results) counts[result.status]++;

  const report = join(directory, "summary.json");
  writeFileSync(report, `${JSON.stringify({ gate, stage: CURRENT_STAGE, ...counts, results }, null, 2)}\n`);

  console.log(logText("tooling.quality.summary", gate, counts.passed, counts.failed, counts.deferred, counts.total));
  console.log(logText("tooling.quality.report", report));
  process.exitCode = counts.failed > 0 ? 1 : 0;
}

main();
