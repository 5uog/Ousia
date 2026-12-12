/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { INVALID_ARGUMENT_STATUS } from "../../../shared/messages/constants/cli-status.mjs";

import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { COMMAND_LOG } from "../../../shared/project/config/logging.mjs";
import { commandRunDirectory, commandRunLabel } from "../../../shared/project/execution/run-directory.mjs";
import { displayProjectPath } from "../../../shared/project/filesystem/paths.mjs";
import messages from "../../../shared/messages/catalog.cjs";
import { PROJECT_ROOT } from "../../../shared/project/config/paths.mjs";
import { runTerminalSession } from "../../../shared/terminal/session.mjs";
import languageConfig from "../../../shared/messages/language.cjs";

async function runLoggedCommand() {
  const { args, language, errors } = languageConfig.parseLanguageOptions(process.argv.slice(2));
  const [name, ...forwarded] = args;
  process.env[languageConfig.LANGUAGE_ENVIRONMENT] = language;

  const directory = commandRunDirectory(name);
  const path = join(directory, `${commandRunLabel(name)}${COMMAND_LOG.extension}`);
  let fd;
  let status = 1;
  let logAvailable = false;

  try {
    mkdirSync(directory, { recursive: true });
    fd = openSync(path, "w");
    logAvailable = true;

    if (errors.length) {
      for (const { code, values } of errors) writeSync(fd, `${messages.formatExportDiagnostic(code, values, language)}\n`);
      status = INVALID_ARGUMENT_STATUS;
    } else {
      const { executeCommand } = await import("../execution/commands.mjs");
      status = executeCommand(name, forwarded, {
        stdio: ["inherit", "inherit", fd]
      });
    }
  } catch (error) {
    if (fd !== undefined) {
      try {
        writeSync(fd, `${error instanceof Error ? error.stack ?? error.message : String(error)}\n`);
      } catch {
        logAvailable = false;
      }
    }
  } finally {
    if (fd !== undefined) {
      try {
        closeSync(fd);
      } catch {
        logAvailable = false;
      }
    }
  }

  if (!logAvailable) {
    console.error(messages.errorText("tooling.command.log_unavailable", name, displayProjectPath(path)));
    return 1;
  }

  if (status !== 0) console.error(messages.logText("tooling.quality.step_failed", name, displayProjectPath(path)));

  return status;
}

const sessionStatus = await runTerminalSession(PROJECT_ROOT);

if (sessionStatus === null) process.exitCode = await runLoggedCommand();
else process.exitCode = sessionStatus;
