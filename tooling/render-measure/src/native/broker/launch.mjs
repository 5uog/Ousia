/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { absolute } from "../../../../repository/src/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";
import { BROKER } from "../../../config/native-broker.mjs";
import { diagnostic, writeJson } from "../../files.mjs";
import { encodedPowerShell } from "../../platform/powershell.mjs";
import { awaitMessage } from "./protocol.mjs";

// Start-Process joins ArgumentList into a Windows command line. These arguments are
// existing paths or numeric/hash values; no quoted or trailing-separator path is accepted.
function commandLine(values) {
  if (values.some((value) => value.includes('"') || value.endsWith("\\"))) throw new Error(messages.errorText("tooling.render_measure.invalid", BROKER.script));
  return values.map((value) => `"${value}"`).join(" ");
}

/** @param {string} execution @param {string} results @param {any} presentMon */
export async function launchBroker(execution, results, presentMon) {
  if (process.platform !== "win32") return null;
  const directory = join(execution, BROKER.directory);
  mkdirSync(directory);
  const args = [absolute(BROKER.script), BROKER.argument, directory, results, String(process.pid), presentMon?.state === "available" ? presentMon.path : "disabled", presentMon?.state === "available" ? presentMon.sha256 : "disabled"];
  const script = `param([string]$Executable,[string]$Arguments)\n$ErrorActionPreference='Stop'\n$process = Start-Process -FilePath $Executable -ArgumentList $Arguments -Verb RunAs -WindowStyle Hidden -PassThru\n$process.Id`;
  const env = { ...process.env };
  delete env.NODE_OPTIONS;
  delete env.ELECTRON_RUN_AS_NODE;
  console.log(messages.logText("tooling.render_measure.native_elevation"));
  const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encodedPowerShell(script, [process.execPath, commandLine(args)])], {
    env,
    windowsHide: true,
    stdio: ["ignore", "pipe", "pipe"]
  });
  const stdout = [], stderr = [];
  child.stdout.on("data", (chunk) => stdout.push(chunk));
  child.stderr.on("data", (chunk) => stderr.push(chunk));
  /** @type {{code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic>}} */
  const launched = await new Promise((resolve) => {
    child.once("error", (error) => resolve({ error: diagnostic(error) }));
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  const details = { launched, stdout: Buffer.concat(stdout).toString("utf8"), stderr: Buffer.concat(stderr).toString("utf8") };
  writeJson(results, BROKER.diagnostics, details);
  let ready;
  const stop = async () => {
    writeFileSync(join(directory, BROKER.shutdown), "");
    const stopped = await awaitMessage(directory, BROKER.stopped, BROKER.commandTimeoutMs);
    writeJson(results, BROKER.diagnostics, { ...details, ready, stopped });
    if (stopped.state !== "stopped") throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(stopped)));
  };
  if (launched.code !== 0) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(details)));
  try {
    ready = await awaitMessage(directory, BROKER.ready, BROKER.startupTimeoutMs);
    writeJson(results, BROKER.diagnostics, { ...details, ready });
    if (ready.state !== "ready") throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(ready)));
    return { stop, directory };
  } catch (error) {
    try {
      await stop();
    } catch (cleanup) {
      writeJson(results, BROKER.diagnostics, { ...details, ready, cleanup: diagnostic(cleanup) });
      // Leave the helper control directory available until the elevated process has exited.
      throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify(diagnostic(cleanup))), { cause: error });
    }
    throw error;
  }
}
