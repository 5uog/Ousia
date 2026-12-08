/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { basename, isAbsolute, join, relative, sep } from "node:path";
import { createInterface } from "node:readline";
import { setTimeout as delay } from "node:timers/promises";
import { absolute } from "../../../repository/src/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { CAPTURE, NATIVE } from "../../config/contract.mjs";
import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { diagnostic, writeJson } from "../files.mjs";
import { linuxTraceConfig } from "./raw-commands.mjs";
import { runLogged, stamp } from "./command-log.mjs";
import { WINDOWS_ETW } from "../../config/windows-etw.mjs";
import { compressWindowsEtw, startWindowsEtw, windowsEtwExecutable } from "./windows-etw.mjs";
import { requireStorage } from "../storage.mjs";

function stopRequest() {
  const input = createInterface({ input: process.stdin, terminal: false });
  const timer = new AbortController();
  const signal = new AbortController();
  const stop = () => signal.abort();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);
  const pending = Promise.race([new Promise((resolve) => {
    input.once("line", () => resolve("requested"));
    input.once("close", () => resolve("stdin-closed"));
    signal.signal.addEventListener("abort", () => resolve("signal"), { once: true });
  }), delay(NATIVE.maximumSeconds * CAPTURE.millisecondsPerSecond, "time-limit", { signal: timer.signal }).catch(() => "disposed")]);
  return {
    pending,
    dispose: () => {
      timer.abort();
      input.close();
      process.stdin.pause();
      process.removeListener("SIGINT", stop);
      process.removeListener("SIGTERM", stop);
    }
  };
}

async function timedCapture(directory, command, args, output, details) {
  const before = stamp();
  const child = spawn(command, args, {
    stdio: ["ignore", "pipe", "pipe"],
    windowsHide: true
  });
  const stdout = [], stderr = [];
  child.stdout.on("data", (chunk) => {
    stdout.push(chunk);
    process.stdout.write(chunk);
  });
  child.stderr.on("data", (chunk) => {
    stderr.push(chunk);
    process.stderr.write(chunk);
  });
  /** @type {Promise<{ code?: number | null, signal?: NodeJS.Signals | null, error?: ReturnType<typeof diagnostic> }>} */
  const finished = new Promise((resolve) => {
    child.once("error", (error) => resolve({ error: diagnostic(error) }));
    child.once("close", (code, signal) => resolve({ code, signal }));
  });
  const request = stopRequest();
  let outcome, reason;
  try {
    console.log(messages.logText("tooling.render_measure.raw_pending", NATIVE.maximumSeconds));
    const first = await Promise.race([finished, request.pending]);
    if (typeof first === "string") {
      reason = first;
      if (reason !== "time-limit") child.kill("SIGINT");
      outcome = await Promise.race([finished, delay(RAW_NATIVE.stopTimeoutMs, null, { ref: false })]);
      if (!outcome) {
        child.kill("SIGKILL");
        outcome = await finished;
      }
    } else outcome = first;
  } finally {
    request.dispose();
    writeFileSync(join(directory, "capture.stdout"), Buffer.concat(stdout));
    writeFileSync(join(directory, "capture.stderr"), Buffer.concat(stderr));
  }
  return { ...details, command, args, before, after: stamp(), outcome, reason, state: outcome?.code === 0 && existsSync(output) ? "captured-unverified" : "failed-or-partial", raw: existsSync(output) ? basename(output) : null };
}

async function macCapture(directory) {
  const command = "xcrun";
  const templates = runLogged(directory, "templates", command, ["xctrace", "list", "templates"]);
  const available = existsSync(join(directory, "templates.stdout")) ? readFileSync(join(directory, "templates.stdout"), "utf8") : "";
  const errors = existsSync(join(directory, "templates.stderr")) ? readFileSync(join(directory, "templates.stderr"), "utf8") : "";
  if (templates.status !== 0 || !`${available}\n${errors}`.includes(RAW_NATIVE.metalTemplate)) return { provider: "xctrace", templates, state: "unavailable" };
  const output = join(directory, RAW_NATIVE.metalOutput);
  return timedCapture(directory, command, ["xctrace", "record", "--template", RAW_NATIVE.metalTemplate, "--all-processes", "--time-limit", `${NATIVE.maximumSeconds}s`, "--output", output, "--no-prompt"], output, { provider: "xctrace Metal System Trace", templates });
}

async function linuxCapture(directory) {
  const probes = ["tracebox", "perfetto"].map((command) => runLogged(directory, command, command, ["--version"]));
  const command = probes.find((probe) => probe.status === 0)?.command;
  const errors = [];
  let configuration, eventSource;
  for (const path of RAW_NATIVE.linuxEvents) {
    try {
      configuration = linuxTraceConfig(readFileSync(path, "utf8"));
      if (configuration) {
        eventSource = path;
        break;
      }
    } catch (error) {
      errors.push({ path, ...diagnostic(error) });
    }
  }
  if (!command || !configuration) return { provider: "Perfetto linux.ftrace", probes, errors, state: "unavailable" };
  const configPath = join(directory, RAW_NATIVE.linuxConfig), output = join(directory, RAW_NATIVE.linuxOutput);
  writeFileSync(configPath, configuration.config);
  return timedCapture(directory, command, ["--txt", "-c", configPath, "-o", output], output, { provider: "Perfetto linux.ftrace", probes, errors, eventSource, events: configuration.events });
}

/** @param {string} directory */
export async function captureRawNative(directory) {
  const root = realpathSync(absolute(CAPTURE.directory));
  const results = realpathSync(directory);
  const path = relative(root, results);
  const parts = path.split(sep);
  if (isAbsolute(path) || parts.length !== 2 || parts[0] === ".." || parts[1] !== CAPTURE.results || existsSync(join(results, CAPTURE.processExit))) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
  const manifest = JSON.parse(readFileSync(join(results, CAPTURE.manifest), "utf8"));
  const environment = JSON.parse(readFileSync(join(results, CAPTURE.environmentFile), "utf8"));
  if (manifest.contract !== CAPTURE.version || environment.platform !== process.platform) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
  const instance = `${RAW_NATIVE.prefix}${randomUUID()}`;
  const output = join(results, RAW_NATIVE.directory, instance);
  mkdirSync(output, { recursive: true });
  const initial = { source: manifest.source?.sha256, instance, browserPid: environment.browserPid, platform: process.platform, started: stamp(), clock: "helper monotonic clock; cross-process identity unverified", state: "started" };
  writeJson(output, CAPTURE.status, initial);
  let result;
  try {
    console.log(messages.logText("tooling.render_measure.raw_path", output));
    if (process.platform === "win32") {
      requireStorage(root, results, undefined, WINDOWS_ETW.workingReserveBytes);
      const stop = startWindowsEtw(output, windowsEtwExecutable());
      const request = stopRequest();
      let reason;
      try {
        console.log(messages.logText("tooling.render_measure.raw_pending", NATIVE.maximumSeconds));
        reason = await request.pending;
      } finally {
        request.dispose();
        result = { ...compressWindowsEtw(output, stop()), reason };
      }
    } else if (process.platform === "darwin") result = await macCapture(output);
    else if (process.platform === "linux") result = await linuxCapture(output);
    else result = { state: "unavailable" };
  } catch (error) {
    result = { state: "failed", diagnostic: diagnostic(error) };
  }
  writeJson(output, CAPTURE.status, { ...initial, ...result, ended: stamp() });
  console.log(messages.logText("tooling.render_measure.finished", result.state));
  return result.state === "captured-unverified" ? 0 : 1;
}
