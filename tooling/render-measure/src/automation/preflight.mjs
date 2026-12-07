/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync } from "node:fs";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { diagnostic, writeJson } from "../files.mjs";
import { windowObserver } from "../scenario.mjs";
import { prepareNativeDrag } from "./native-drag.mjs";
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
  let drag, stopObserver, outcome, failure;
  try {
    drag = await prepare(window, directory, edge, signal, executable, NATIVE_DRAG.preflightDurationMs);
    stopObserver = windowObserver(window, screen);
    observation.measurementStartNs = process.hrtime.bigint().toString();
    observation.nativeDrag = await drag.run();
  } catch (error) {
    failure = error;
  } finally {
    observation.measurementEndNs = process.hrtime.bigint().toString();
    if (stopObserver) observation.main = stopObserver();
    if (drag) {
      try {
        outcome = await drag.stop();
      } catch (error) {
        failure ??= error;
      }
    }
  }
  const activity = scenarioActivity(AUTOMATION.nativeResize, observation, edge);
  const success = !failure && Boolean(outcome?.outcome) && activity.state === "observed";
  writeJson(directory, CAPTURE.observations, observation);
  writeJson(directory, CAPTURE.status, { state: success ? "observed" : "failed", activity, outcome, diagnostic: failure ? diagnostic(failure) : null });
  if (!success) throw new Error(messages.errorText("tooling.render_measure.invalid", JSON.stringify({ edge, activity, outcome })), { cause: failure });
  return activity;
}
