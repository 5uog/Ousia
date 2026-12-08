/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE, SCENARIO } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { diagnostic, writeJson } from "../files.mjs";
import { windowObserver } from "../scenario.mjs";
import { NativeDragCleanupError, prepareNativeDrag } from "./native-drag.mjs";
import { scenarioActivity } from "./activity.mjs";

/** @param {Electron.BrowserWindow} window @param {typeof import("electron").screen} screen @param {string} directory @param {string} executable @param {string} edge @param {AbortSignal} signal */
export async function verifyNativeResize(window, screen, directory, executable, edge, signal, prepare = prepareNativeDrag) {
  mkdirSync(directory, { recursive: true });
  const observation = {
    measurementStartNs: null,
    measurementEndNs: null,
    main: [],
    nativeDrag: null
  };
  let drag, stopObserver, outcome, failure, cleanupFailure;
  let stage = "prepare";
  try {
    drag = await prepare(window, directory, edge, signal, executable, NATIVE_DRAG.preflightDurationMs);
    stage = "observe";
    stopObserver = windowObserver(window, screen);
    observation.measurementStartNs = process.hrtime.bigint().toString();
    stage = "run";
    observation.nativeDrag = await drag.run();
  } catch (error) {
    failure = error;
  } finally {
    observation.measurementEndNs = process.hrtime.bigint().toString();
    if (stopObserver) observation.main = stopObserver();
    if (drag) {
      try {
        outcome = await drag.stop();
        observation.nativeDrag ??= outcome?.data ?? null;
      } catch (error) {
        cleanupFailure = error;
      }
    }
  }
  const activity = scenarioActivity(SCENARIO.nativeResize, observation, edge);
  const cleanupUnconfirmed = failure instanceof NativeDragCleanupError || Boolean(drag && (!outcome?.outcome || cleanupFailure));
  const success = !failure && !cleanupUnconfirmed && outcome?.outcome?.code === 0 && activity.state === "observed";
  const evidence = { edge, stage, activity, outcome: outcome ?? null, diagnostic: failure ? diagnostic(failure) : null, cleanupDiagnostic: cleanupFailure ? diagnostic(cleanupFailure) : null, cleanupUnconfirmed };
  writeJson(directory, CAPTURE.observations, observation);
  writeJson(directory, CAPTURE.status, { state: success ? "observed" : "failed", ...evidence });
  if (cleanupUnconfirmed) throw new NativeDragCleanupError(messages.errorText("tooling.render_measure.invalid", JSON.stringify(evidence)), { cause: cleanupFailure ?? failure });
  if (!success) throw new Error(messages.errorText("tooling.render_measure.invalid", JSON.stringify(evidence)), { cause: failure });
  return activity;
}

/** @param {string} directory @param {AbortSignal} signal @param {(edge: string, directory: string) => Promise<any>} check @param {(text: string) => void} report */
export async function runResizePreflights(directory, signal, check, report) {
  const edges = [];
  const save = (state) => {
    const result = { state, edges };
    writeJson(directory, CAPTURE.status, result);
    return result;
  };
  try {
    for (const edge of AUTOMATION.edgeNames) {
      signal.throwIfAborted();
      const target = join(directory, edge);
      try {
        const activity = await check(edge, target);
        edges.push({ edge, state: "observed", activity });
      } catch (error) {
        const failure = { edge, state: "failed", diagnostic: diagnostic(error) };
        edges.push(failure);
        report(messages.logText("tooling.render_measure.scenario_incomplete", edge, failure.diagnostic.message, target));
        if (error instanceof NativeDragCleanupError || signal.aborted) throw error;
      }
      save("running");
    }
    return save(edges.every(({ state }) => state === "observed") ? "observed" : "incomplete");
  } catch (error) {
    save(signal.aborted ? "cancelled" : "failed");
    throw error;
  }
}
