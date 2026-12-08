/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, realpathSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { CAPTURE, NATIVE, SCENARIO } from "../../../config/contract.mjs";
import { AUTOMATION } from "../../../config/automation.mjs";
import { BROKER } from "../../../config/native-broker.mjs";
import { STORAGE } from "../../../config/storage.mjs";
import { RAW_NATIVE } from "../../../config/native-raw.mjs";
import { absolute } from "../../../../repository/src/paths.mjs";
import messages from "../../../../messages/src/catalog.cjs";
import { diagnostic } from "../../files.mjs";
import { startNative } from "../../native.mjs";
import { compressWindowsEtw, startWindowsEtw, windowsEtwExecutable } from "../windows-etw.mjs";
import { requireStorage } from "../../storage.mjs";
import { WINDOWS_ETW } from "../../../config/windows-etw.mjs";
import { rawCapturePolicy, rawFallbackTrigger } from "./policy.mjs";
import { readMessage, requestName, responseName, safeChildDirectory, writeAtomic } from "./protocol.mjs";

/** @param {any} request @param {number} sequence @param {any[]} plan @param {number} browserPid */
export function validateBrokerRequest(request, sequence, plan, browserPid) {
  if (request?.sequence !== sequence || typeof request.scenario !== "string") return null;
  const entry = plan.find(({ index, name }) => `${index}-${name}` === request.scenario);
  if (!entry?.supported || entry.name === SCENARIO.pixels) return null;
  if (request.operation === BROKER.requests.stop && Object.keys(request).length === 3) return entry;
  if (request.operation !== BROKER.requests.start || Object.keys(request).length !== 4 || !Array.isArray(request.pids) || !request.pids.includes(browserPid) || !request.pids.every((pid) => Number.isSafeInteger(pid) && pid > 0)) return null;
  return entry;
}

function parentExists(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error?.code !== "ESRCH";
  }
}

function verifiedPresentMon(path, hash) {
  if (path === "disabled" && hash === "disabled") return null;
  const executable = realpathSync(path);
  if (createHash("sha256").update(readFileSync(executable)).digest("hex") !== hash) throw new Error(messages.errorText("tooling.render_measure.presentmon_invalid", path));
  return executable;
}

/** @param {string} directory @param {string} results @param {number} parentPid @param {string} path @param {string} hash */
export async function runBroker(directory, results, parentPid, path, hash) {
  let sequence = 1, priorStop, failure, rawCleanupFailure;
  /** @type {ReturnType<typeof rawFallbackTrigger>} */
  let fallback = null;
  /** @type {{scenario: string, entry: any, rawPolicy: string, presentMonRequested: boolean, deadline: number, presentMon: Awaited<ReturnType<typeof startNative>>, presentMonError?: ReturnType<typeof diagnostic>, raw: ReturnType<typeof startWindowsEtw> | null, rawError?: ReturnType<typeof diagnostic>} | undefined} */
  let active;
  const stopActive = async (reason) => {
    if (!active) return null;
    const current = active;
    active = undefined;
    let raw = null, rawError = current.rawError;
    try {
      raw = current.raw ? current.raw() : null;
      if (raw && !raw.cleanupConfirmed) rawCleanupFailure = { scenario: current.scenario, raw };
    } catch (error) {
      rawError = diagnostic(error);
      rawCleanupFailure = { scenario: current.scenario, rawError };
    }
    let records, presentMonError = current.presentMonError;
    try {
      records = current.presentMon ? await current.presentMon() : null;
    } catch (error) {
      presentMonError = diagnostic(error);
    }
    if (raw) {
      try {
        raw = compressWindowsEtw(join(results, current.scenario, RAW_NATIVE.directory), raw);
      } catch (error) {
        rawError = diagnostic(error);
      }
    }
    const result = { scenario: current.scenario, records, raw, presentMonError, rawError, reason, rawPolicy: current.rawPolicy };
    const initial = { native: current.presentMonRequested ? current.presentMonError ? "startup-failed" : "started" : "not-requested", rawNative: raw?.state ?? "not-requested" };
    fallback ??= rawFallbackTrigger(current.entry, initial, result);
    return { ...result, rawFallback: fallback };
  };
  try {
    const root = realpathSync(absolute(CAPTURE.directory));
    if (process.platform !== "win32" || !Number.isSafeInteger(parentPid) || parentPid <= 0 || basename(directory) !== BROKER.directory || basename(results) !== CAPTURE.results || dirname(realpathSync(dirname(results))) !== root) throw new Error(messages.errorText("tooling.render_measure.invalid", results));
    const session = dirname(results);
    const execution = safeChildDirectory(session, CAPTURE.execution);
    if (realpathSync(dirname(directory)) !== execution) throw new Error(messages.errorText("tooling.render_measure.invalid", directory));
    directory = safeChildDirectory(execution, BROKER.directory);
    results = safeChildDirectory(session, CAPTURE.results);
    const temporary = safeChildDirectory(execution, CAPTURE.temporary);
    for (const name of STORAGE.temporaryVariables) process.env[name] = temporary;
    const presentMon = verifiedPresentMon(path, hash);
    const etw = windowsEtwExecutable();
    writeAtomic(directory, BROKER.ready, { state: "ready", pid: process.pid, presentMon: presentMon !== null });
    while (!existsSync(join(directory, BROKER.shutdown)) && parentExists(parentPid)) {
      if (active && Date.now() >= active.deadline) priorStop = await stopActive("time-limit");
      const request = readMessage(directory, requestName(sequence));
      if (!request) {
        await delay(BROKER.pollMs);
        continue;
      }
      try {
        const plan = readMessage(results, AUTOMATION.plan)?.entries ?? [];
        const browserPid = readMessage(results, CAPTURE.environmentFile)?.browserPid;
        const entry = validateBrokerRequest(request, sequence, plan, browserPid);
        if (!entry) throw new Error(messages.errorText("tooling.render_measure.invalid", requestName(sequence)));
        let value;
        if (request.operation === BROKER.requests.start) {
          if (active || rawCleanupFailure) throw new Error(messages.errorText("tooling.render_measure.invalid", request.scenario));
          const scenario = safeChildDirectory(results, request.scenario);
          if (existsSync(join(scenario, CAPTURE.native))) throw new Error(messages.errorText("tooling.render_measure.invalid", request.scenario));
          const rawPolicy = rawCapturePolicy(entry, fallback !== null || presentMon === null);
          active = { scenario: request.scenario, entry, rawPolicy, presentMonRequested: presentMon !== null, deadline: Date.now() + NATIVE.maximumSeconds * CAPTURE.millisecondsPerSecond, presentMon: null, raw: null };
          try {
            active.presentMon = await startNative(scenario, request.pids, presentMon);
          } catch (error) {
            active.presentMonError = diagnostic(error);
          }
          if (!active.presentMonError && rawPolicy !== "not-requested") {
            try {
              requireStorage(root, results, execution, WINDOWS_ETW.workingReserveBytes);
              const output = join(scenario, RAW_NATIVE.directory);
              mkdirSync(output);
              active.raw = startWindowsEtw(output, etw);
            } catch (error) {
              active.rawError = diagnostic(error);
              if (error instanceof Error && error.cause && typeof error.cause === "object" && "cleanupConfirmed" in error.cause && error.cause.cleanupConfirmed === false) rawCleanupFailure = { scenario: active.scenario, rawError: active.rawError, raw: error.cause };
            }
          }
          active.deadline = Date.now() + NATIVE.maximumSeconds * CAPTURE.millisecondsPerSecond;
          value = { presentMon: active.presentMonError ? "startup-failed" : active.presentMon ? "started" : "not-requested", presentMonError: active.presentMonError ?? null, raw: rawPolicy === "not-requested" ? "not-requested" : active.raw ? "started" : "startup-failed", rawError: active.rawError ?? null, rawPolicy, rawFallback: fallback };
          priorStop = null;
        } else {
          if (active?.scenario === request.scenario) priorStop = await stopActive("scenario-finished");
          if (priorStop?.scenario !== request.scenario) throw new Error(messages.errorText("tooling.render_measure.invalid", request.scenario));
          value = priorStop;
        }
        writeAtomic(directory, responseName(sequence), { sequence, state: "ok", value });
      } catch (error) {
        const cleanup = await stopActive("request-failed");
        writeAtomic(directory, responseName(sequence), { sequence, state: "failed", error: diagnostic(error), cleanup });
      }
      sequence += 1;
    }
  } catch (error) {
    failure = diagnostic(error);
    if (!existsSync(join(directory, BROKER.ready))) writeAtomic(directory, BROKER.ready, { state: "failed", error: failure });
  } finally {
    const cleanup = await stopActive("broker-shutdown");
    writeAtomic(directory, BROKER.stopped, { state: failure || rawCleanupFailure ? "failed" : "stopped", failure, cleanup, rawCleanupFailure, sequence });
  }
}
