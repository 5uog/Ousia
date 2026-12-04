/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { join } from "node:path";
import { LOGGED_REPOSITORY_COMMANDS, QUALITY_REPORT, qualityRunDirectory } from "../config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";
import languageConfig from "../../messages/config/language.cjs";

const { args, language, errors } = languageConfig.parseLanguageOptions(process.argv.slice(2));
const [name, ...forwarded] = args;
process.env[languageConfig.LANGUAGE_ENVIRONMENT] = language;

/** @param {number} fd */
function writeLanguageErrors(fd) {
  for (const { code, values } of errors) {
    writeSync(fd, `${messages.formatExportDiagnostic(code, values, language)}\n`);
  }
}

async function runLoggedCommand() {
  const directory = qualityRunDirectory(name);
  const path = join(directory, `${name.replaceAll(":", "-")}${QUALITY_REPORT.stepLogExtension}`);
  let fd;
  let status = 1;
  let logAvailable = false;

  try {
    mkdirSync(directory, { recursive: true });
    fd = openSync(path, "w");
    logAvailable = true;
    console.log(messages.logText("tooling.command.log", name, path));

    if (errors.length) {
      writeLanguageErrors(fd);
      status = 2;
    } else {
      const { executeCommand } = await import("../src/commands.mjs");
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
    console.error(messages.errorText("tooling.command.log_unavailable", name, path));
    return 1;
  }

  if (status === 0) console.log(messages.logText("tooling.quality.step_passed", name));
  else console.error(messages.logText("tooling.quality.step_failed", name, path));

  return status;
}

async function main() {
  if (LOGGED_REPOSITORY_COMMANDS.includes(name)) return runLoggedCommand();

  if (errors.length) {
    for (const { code, values } of errors) console.error(messages.formatExportDiagnostic(code, values, language));
    return 2;
  }

  try {
    const { executeCommand } = await import("../src/commands.mjs");
    return executeCommand(name, forwarded);
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    return 1;
  }
}

process.exitCode = await main();
