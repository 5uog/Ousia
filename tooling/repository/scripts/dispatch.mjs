/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, mkdirSync, openSync, writeSync } from "node:fs";
import { join } from "node:path";
import { QUALITY_REPORT, qualityRunDirectory, qualityRunLabel } from "../config/paths.mjs";
import { replayCommandOutput } from "../src/process.mjs";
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
  const path = join(directory, `${qualityRunLabel(name)}${QUALITY_REPORT.stepLogExtension}`);
  let fd;
  let status = 1;
  let logAvailable = false;

  try {
    mkdirSync(directory, { recursive: true });
    fd = openSync(path, "w");
    logAvailable = true;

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
    if (!logAvailable) console.error(error);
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

  if (status !== 0) {
    await replayCommandOutput(path);
    console.error(messages.logText("tooling.quality.step_failed", name, path));
  }

  return status;
}

process.exitCode = await runLoggedCommand();
