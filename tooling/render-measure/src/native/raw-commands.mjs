/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RAW_NATIVE } from "../../config/native-raw.mjs";
import { CAPTURE, NATIVE } from "../../config/contract.mjs";
import messages from "../../../messages/src/catalog.cjs";

/** @param {string} operation @param {string} instance @param {string} [output] */
export function wprArguments(operation, instance, output) {
  const named = ["-instancename", instance];
  if (operation === "start") return ["-start", RAW_NATIVE.wprProfile, "-filemode", ...named];
  if (operation === "status") return ["-status", ...named];
  if (operation === "stop" && output) return ["-stop", output, ...named];
  if (operation === "cancel") return ["-cancel", ...named];
  throw new Error(messages.errorText("tooling.render_measure.invalid", operation));
}

/** @param {string} available */
export function linuxTraceConfig(available) {
  const events = [...new Set(available.split(/\r?\n/u).map((line) => line.trim()).filter((line) => RAW_NATIVE.linuxEventPattern.test(line)).map((line) => line.replace(":", "/")))].sort();
  if (!events.length) return null;
  return { events, config: `duration_ms: ${NATIVE.maximumSeconds * CAPTURE.millisecondsPerSecond}\nbuffers { size_kb: ${RAW_NATIVE.linuxBufferKb} fill_policy: DISCARD }\ndata_sources { config { name: "linux.ftrace" ftrace_config {\n${events.map((event) => `ftrace_events: ${JSON.stringify(event)}`).join("\n")}\n} } }\n` };
}
