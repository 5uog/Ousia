/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { reportRepositoryCommand } from "../../../shared/repository/execution/commands.mjs";
import { displayProjectPath } from "../../../shared/repository/filesystem/paths.mjs";
import { GATES } from "../config/gates.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import { terminalColors, paintTerminalText } from "../../../shared/terminal/colors.mjs";
import messages from "../../../shared/messages/catalog.cjs";
import languageConfig from "../../../shared/messages/language.cjs";
import { runStep } from "./step.mjs";
import { createGateReport } from "./report.mjs";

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

  const report = createGateReport(gate, steps, directory);

  for (const step of steps) {
    if (aggregate) reportRepositoryCommand(step.name);

    const result = runStep(step, directory, forwarded, aggregate, showOutput);
    report.record(result);

    if (gate === "format" && result.status === "failed") break;
  }

  const { passed, failed, deferred, total, results } = report.finish();

  if (!showOutput) {
    const colored = terminalColors(process.env, Boolean(process.stdout.isTTY));
    const passCount = paintTerminalText(passed, passed > 0 ? "success" : null, colored);
    const failCount = paintTerminalText(failed, failed > 0 ? "failure" : null, colored);
    const deferredCount = paintTerminalText(deferred, deferred > 0 ? "warning" : null, colored);

    sectionBoundary();
    console.log(messages.logText("tooling.quality.summary", gate, passCount, failCount, deferredCount, total));
    console.log(messages.logText("tooling.quality.report", displayProjectPath(report.path)));
  } else if (failed > 0) {
    if (gate === "format" && results.length < steps.length) console.log(messages.logText("tooling.format.remaining", steps.length - results.length));

    console.log(messages.logText("tooling.quality.report", displayProjectPath(report.path)));
  }

  if (failed === 0) return 0;
  return aggregate ? 1 : results[0].exitCode ?? 1;
}
