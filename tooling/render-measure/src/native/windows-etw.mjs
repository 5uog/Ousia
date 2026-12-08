/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { existsSync, lstatSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { randomUUID } from "node:crypto";
import { WINDOWS_ETW } from "../../config/windows-etw.mjs";
import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import { runLogged } from "./command-log.mjs";
import { diagnostic, writeJson } from "../files.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {string} directory @param {string} instance */
export function windowsEtwArguments(directory, instance) {
  const { commands, flags } = WINDOWS_ETW;
  return {
    start: [commands.create, commands.trace, instance, flags.direct, flags.output, join(directory, WINDOWS_ETW.output), flags.format, WINDOWS_ETW.format, flags.maximum, String(WINDOWS_ETW.maximumMiB), flags.buffer, String(WINDOWS_ETW.bufferKb), flags.buffers, String(WINDOWS_ETW.minimumBuffers), String(WINDOWS_ETW.maximumBuffers), flags.clock, WINDOWS_ETW.clock, flags.providers, join(directory, WINDOWS_ETW.providerList)],
    query: [commands.query, instance, flags.direct],
    stop: [commands.stop, instance, flags.direct],
    queryAll: [commands.query, flags.direct]
  };
}

/** @param {{status: number | null, signal: unknown, error: unknown}} result */
function succeeded(result) {
  return result.status === 0 && !result.signal && !result.error;
}

/** @param {string} directory @param {string} command @param {typeof runLogged} [run] */
export function startWindowsEtw(directory, command, run = runLogged) {
  const instance = `${RAW_NATIVE.prefix}${randomUUID()}`;
  const output = join(directory, WINDOWS_ETW.output);
  const args = windowsEtwArguments(directory, instance);
  const log = WINDOWS_ETW.logs;
  if (!isAbsolute(command) || existsSync(output)) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
  const providers = WINDOWS_ETW.providers.map(({ name, keywordMask, level }) => `${name} ${keywordMask} ${level}`).join("\r\n");
  writeFileSync(join(directory, WINDOWS_ETW.providerList), `${providers}\r\n`, { flag: "wx" });
  const initial = { provider: WINDOWS_ETW.provider, instance, maximumBytes: WINDOWS_ETW.maximumBytes, providers: WINDOWS_ETW.providers };
  const invoke = (label, args) => {
    try {
      return run(directory, label, command, args);
    } catch (error) {
      return { command, args, before: null, after: null, status: null, signal: null, error: diagnostic(error) };
    }
  };
  writeJson(directory, CAPTURE.status, { ...initial, state: "starting" });
  const start = invoke(log.start, args.start);
  const afterStart = succeeded(start) ? invoke(log.afterStart, args.query) : null;
  const stop = () => {
    const beforeStop = invoke(log.beforeStop, args.query);
    const stopped = invoke(log.stop, args.stop);
    const afterStop = invoke(log.afterStop, args.queryAll);
    const listing = join(directory, `${log.afterStop}${RAW_NATIVE.stdoutSuffix}`);
    const bytes = existsSync(listing) ? readFileSync(listing) : null;
    const cleanupConfirmed = Boolean(succeeded(afterStop) && bytes?.length && !bytes.includes(Buffer.from(instance)) && !bytes.includes(Buffer.from(instance, "utf16le")));
    const stat = existsSync(output) ? lstatSync(output) : null;
    const size = stat?.isFile() && !stat.isSymbolicLink() ? stat.size : 0;
    const complete = succeeded(start) && afterStart !== null && succeeded(afterStart) && succeeded(beforeStop) && succeeded(stopped) && cleanupConfirmed && size > 0 && size < WINDOWS_ETW.maximumBytes;
    const state = complete ? "captured-unverified" : "failed-or-partial";
    const result = { ...initial, start, afterStart, beforeStop, stopped, afterStop, cleanupConfirmed, bytes: size, rawEtl: size ? WINDOWS_ETW.output : null, state };
    writeJson(directory, CAPTURE.status, result);
    return result;
  };
  if (!succeeded(start) || !afterStart || !succeeded(afterStart)) {
    const result = stop();
    throw new Error(messages.errorText("tooling.render_measure.unavailable", join(directory, CAPTURE.status)), { cause: result });
  }
  try {
    writeJson(directory, CAPTURE.status, { ...initial, start, afterStart, state: "started" });
  } catch (error) {
    stop();
    throw error;
  }
  return stop;
}

export function windowsEtwExecutable() {
  const root = process.env[WINDOWS_ETW.systemRootEnvironment];
  if (!root || !isAbsolute(root)) throw new Error(messages.errorText("tooling.render_measure.unavailable", WINDOWS_ETW.command));
  const command = join(root, WINDOWS_ETW.systemDirectory, WINDOWS_ETW.command);
  if (!existsSync(command)) throw new Error(messages.errorText("tooling.render_measure.unavailable", command));
  return command;
}
