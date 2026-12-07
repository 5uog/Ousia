/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { absolute } from "../../../repository/src/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";
import { AUTOMATION } from "../../config/automation.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import { diagnostic } from "../files.mjs";

import { encodedPowerShell } from "../platform/powershell.mjs";

/** @param {Electron.BrowserWindow} window @param {string} directory @param {string} edge @param {AbortSignal} signal */
export async function prepareNativeDrag(window, directory, edge, signal) {
  if (process.platform !== "win32" || !AUTOMATION.edgeNames.includes(edge)) throw new Error(messages.errorText("tooling.render_measure.unavailable", edge));
  const handle = window.getNativeWindowHandle();
  const hwnd = (handle.length === BigUint64Array.BYTES_PER_ELEMENT ? handle.readBigUInt64LE() : BigInt(handle.readUInt32LE())).toString();
  const ready = join(directory, AUTOMATION.nativeReady), go = join(directory, AUTOMATION.nativeGo), stop = join(directory, AUTOMATION.nativeStop), output = join(directory, AUTOMATION.nativeOutput);
  const script = readFileSync(absolute(AUTOMATION.nativeScript), "utf8");
  const args = [hwnd, edge, ready, go, stop, output, CAPTURE.durationMs, AUTOMATION.dragIntervalMs, AUTOMATION.dragAmplitudePx, AUTOMATION.dragStepPx, AUTOMATION.dragHitScanPx, AUTOMATION.dragSettleMs, AUTOMATION.dragStartTimeoutMs].map(String);
  const child = spawn("powershell.exe", ["-NoProfile", "-NonInteractive", "-EncodedCommand", encodedPowerShell(script, args)], {
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"]
  });
  const errors = [];
  child.stderr.on("data", (chunk) => errors.push(chunk));
  let outcome;
  const finished = new Promise((resolve) => {
    child.once("error", (error) => {
      outcome = { error: diagnostic(error) };
      resolve(outcome);
    });
    child.once("close", (code, signal) => {
      outcome = { code, signal };
      resolve(outcome);
    });
  });
  const read = () => existsSync(output) ? JSON.parse(readFileSync(output, "utf8")) : null;
  const stopDrag = async () => {
    writeFileSync(stop, "");
    const result = await Promise.race([finished, delay(AUTOMATION.dragTimeoutMs, null, { ref: false })]);
    // Never force-kill a helper that may own a pressed mouse button; its bounded loop releases it in finally.
    if (!result && !existsSync(go)) child.kill();
    writeFileSync(join(directory, AUTOMATION.nativeStderr), Buffer.concat(errors));
    return { outcome: result, data: read() };
  };
  try {
    const deadline = Date.now() + AUTOMATION.readyTimeoutMs;
    while (!existsSync(ready)) {
      signal.throwIfAborted();
      if (outcome || Date.now() >= deadline) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ edge, outcome, result: read() })));
      await delay(CAPTURE.startupPollMs, undefined, { signal });
    }
  } catch (error) {
    await stopDrag();
    throw error;
  }
  return {
    async run() {
      signal.throwIfAborted();
      writeFileSync(go, "");
      const cancel = () => writeFileSync(stop, "");
      signal.addEventListener("abort", cancel, { once: true });
      try {
        const result = await Promise.race([finished, delay(CAPTURE.durationMs + AUTOMATION.dragTimeoutMs, null, { ref: false })]);
        const data = read();
        if (!result || outcome?.code !== 0 || data?.state !== "completed") throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ edge, outcome, data })));
        return data;
      } finally {
        signal.removeEventListener("abort", cancel);
      }
    },
    stop: stopDrag
  };
}
