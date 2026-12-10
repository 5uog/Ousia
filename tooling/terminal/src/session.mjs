/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { constants } from "node:os";
import { TERMINAL_SESSION } from "../config/presentation.mjs";
import { createTerminalRenderer } from "./render.mjs";
import { createPathPrefixProjection } from "./paths.mjs";
import { terminalColors, terminalChildEnvironment } from "./colors.mjs";
import messages from "../../messages/src/catalog.cjs";

/** @param {string} [projectRoot] @returns {Promise<number | null>} */
export async function runTerminalSession(projectRoot) {
  const { environment, active, failureExitCode, signalExitBase, signals } = TERMINAL_SESSION;
  if (process.env[environment] === active) return null;

  const pathPrefixes = projectRoot ? createPathPrefixProjection(projectRoot) : () => [];
  const colors = { output: terminalColors(process.env, Boolean(process.stdout.isTTY)), diagnostic: terminalColors(process.env, Boolean(process.stderr.isTTY)) };
  const renderer = createTerminalRenderer((text) => {
    process.stdout.write(text);
  }, (text) => {
    process.stderr.write(text);
  }, colors, (text, isDiagnostic) => (isDiagnostic ? process.stderr.isTTY : process.stdout.isTTY) ? pathPrefixes(text) : []);
  const stdout = renderer.stream(false);
  const stderr = renderer.stream(true);
  const colored = colors.output || colors.diagnostic;
  const terminal = process.stdout.isTTY ? process.stdout : process.stderr.isTTY ? process.stderr : undefined;
  const depth = colored ? terminal?.getColorDepth() : undefined;
  const env = terminalChildEnvironment(process.env, colored, depth);
  const child = spawn(process.execPath, [...process.execArgv, ...process.argv.slice(1)], {
    env: { ...env, [environment]: active },
    stdio: ["inherit", "pipe", "pipe"],
    windowsHide: true
  });

  child.stdout.on("data", stdout.write);
  child.stderr.on("data", stderr.write);
  child.stdout.once("end", stdout.end);
  child.stderr.once("end", stderr.end);

  const handlers = signals.map((signal) => {
    const handler = () => {
      if (child.exitCode === null && child.signalCode === null) child.kill(signal);
    };
    process.on(signal, handler);
    return { signal, handler };
  });

  return new Promise((resolve) => {
    child.once("error", (error) => renderer.line(messages.errorText("tooling.command", process.execPath, error.message), true));
    child.once("close", (code, signal) => {
      for (const { signal: name, handler } of handlers) process.off(name, handler);
      resolve(code ?? (signal ? signalExitBase + (constants.signals[signal] ?? failureExitCode) : failureExitCode));
    });
  });
}
