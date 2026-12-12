/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { run } from "../../../tooling/repository/src/execution/process.mjs";
import { nativeColor } from "./config/terminal.fixture.mjs";
import { runTerminalSession } from "../../../tooling/terminal/src/session.mjs";
import { sectionBoundary } from "../../../tooling/terminal/src/render.mjs";
import { reportRepositoryCommand } from "../../../tooling/repository/src/execution/commands.mjs";
import { PROJECT_ROOT } from "../../../tooling/repository/config/paths.mjs";
import { PRODUCT_NAME } from "../../../tooling/repository/config/manifest.mjs";
import languageConfig from "../../../tooling/messages/config/language.cjs";
import messages from "../../../tooling/messages/src/catalog.cjs";

const status = await runTerminalSession(PROJECT_ROOT);

if (status !== null) process.exitCode = status;
else {
  const [language, failure, mode] = process.argv.slice(2);
  process.env[languageConfig.LANGUAGE_ENVIRONMENT] = language;
  const catalog = messages.forLanguage(language);
  const step = "build:compile";

  if (mode === nativeColor.argument) {
    run(process.execPath, [...nativeColor.command]);
    const captured = run(process.execPath, [...nativeColor.command], { encoding: "utf8", stdio: "pipe" });
    process.stdout.write(captured.stdout);
  } else if (failure) {
    process.stdout.write(`\n\n${catalog.logText("tooling.quality.step_failed", step, failure)}\n\n`);
    process.stderr.write(`${catalog.errorText("tooling.invalid", failure)}\n`);
    process.exitCode = 7;
  } else {
    reportRepositoryCommand(step);
    process.stdout.write(`\n\n${catalog.logText("tooling.quality.step_passed", step)}\r\n\r\n`);
    sectionBoundary();
    process.stdout.write(`${catalog.logText("tooling.dev.launch", PRODUCT_NAME)}\n\n`);
  }
}
