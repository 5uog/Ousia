/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { isAbsolute, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import messages from "../../../messages/src/catalog.cjs";
import { AUTOMATION } from "../../config/automation.mjs";
import { NATIVE_DRAG } from "../../config/native-drag.mjs";
import { CAPTURE } from "../../config/contract.mjs";
import { diagnostic, writeJson } from "../files.mjs";

export class NativeDragCleanupError extends Error {}

/** @param {{isDestroyed(): boolean, isFocused(): boolean, focus(): void, moveTop(): void}} window @param {AbortSignal} signal */
export async function focusNativeWindow(window, signal) {
  signal.throwIfAborted();
  if (window.isDestroyed()) throw new Error(messages.errorText("tooling.render_measure.unavailable", "native-resize-window-destroyed"));
  window.moveTop();
  if (!window.isFocused()) window.focus();
  const deadline = Date.now() + NATIVE_DRAG.focusTimeoutMs;
  while (!window.isDestroyed() && !window.isFocused() && Date.now() < deadline) {
    await delay(CAPTURE.startupPollMs, undefined, { signal });
  }
  signal.throwIfAborted();
  if (window.isDestroyed()) throw new Error(messages.errorText("tooling.render_measure.unavailable", "native-resize-window-destroyed"));
}

/** @param {Electron.BrowserWindow} window @param {string} directory @param {string} edge @param {AbortSignal} signal @param {string} executable @param {number} [durationMs] */
export async function prepareNativeDrag(window, directory, edge, signal, executable, durationMs = CAPTURE.durationMs) {
  if (process.platform !== "win32" || !AUTOMATION.edgeNames.includes(edge)) throw new Error(messages.errorText("tooling.render_measure.unavailable", edge));
  if (!executable || !isAbsolute(executable) || !existsSync(executable)) throw new Error(messages.errorText("tooling.render_measure.unavailable", executable));
  await focusNativeWindow(window, signal);
  const handle = window.getNativeWindowHandle();
  const hwnd = (handle.length === BigUint64Array.BYTES_PER_ELEMENT ? handle.readBigUInt64LE() : BigInt(handle.readUInt32LE())).toString();
  const ready = join(directory, NATIVE_DRAG.nativeReady), go = join(directory, NATIVE_DRAG.nativeGo), stop = join(directory, NATIVE_DRAG.nativeStop), output = join(directory, NATIVE_DRAG.nativeOutput);
  const args = [hwnd, process.pid, edge, ready, go, stop, output, durationMs, NATIVE_DRAG.dragIntervalMs, NATIVE_DRAG.dragAmplitudePx, NATIVE_DRAG.dragStepPx, NATIVE_DRAG.dragHitScanPx, NATIVE_DRAG.dragSettleMs, NATIVE_DRAG.dragStartTimeoutMs].map(String);
  writeJson(directory, NATIVE_DRAG.nativeProcess, { executable, args, state: "launching" });
  const child = spawn(executable, args, {
    windowsHide: true,
    stdio: ["ignore", "ignore", "pipe"]
  });
  const errors = [];
  child.stderr?.on("data", (chunk) => errors.push(chunk));
  let outcome;
  const finished = new Promise((resolve) => {
    child.once("error", (error) => {
      outcome = { error: diagnostic(error) };
      resolve(outcome);
    });
    child.once("close", (code, signal) => {
      outcome ??= { code, signal };
      resolve(outcome);
    });
  });
  const read = () => existsSync(output) ? JSON.parse(readFileSync(output, "utf8")) : null;
  const stopDrag = async () => {
    writeFileSync(stop, "");
    const result = await Promise.race([finished, delay(NATIVE_DRAG.dragTimeoutMs, null, { ref: false })]);
    // Never force-kill a helper that may own a pressed mouse button; its bounded loop releases it in finally.
    if (!result && !existsSync(go)) child.kill();
    writeFileSync(join(directory, NATIVE_DRAG.nativeStderr), Buffer.concat(errors));
    const data = read();
    writeJson(directory, NATIVE_DRAG.nativeProcess, { executable, args, outcome: result, dataState: data?.state ?? null });
    return { outcome: result, data };
  };
  try {
    const deadline = Date.now() + AUTOMATION.readyTimeoutMs;
    while (!existsSync(ready)) {
      signal.throwIfAborted();
      if (outcome || Date.now() >= deadline) throw new Error(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ edge, outcome, result: read() })));
      await delay(CAPTURE.startupPollMs, undefined, { signal });
    }
    const readiness = JSON.parse(readFileSync(ready, "utf8"));
    if (readiness.state !== "ready" || readiness.edge !== edge || outcome) throw new Error(messages.errorText("tooling.render_measure.invalid", JSON.stringify({ edge, readiness, outcome })));
  } catch (error) {
    let cleanup;
    try {
      cleanup = await stopDrag();
    } catch (cleanupError) {
      throw new NativeDragCleanupError(messages.errorText("tooling.render_measure.unavailable", JSON.stringify({ edge, failure: diagnostic(error), cleanup: diagnostic(cleanupError) })), { cause: error });
    }
    const details = JSON.stringify({ edge, failure: diagnostic(error), cleanup });
    if (!cleanup.outcome) throw new NativeDragCleanupError(messages.errorText("tooling.render_measure.unavailable", details), { cause: error });
    throw new Error(messages.errorText("tooling.render_measure.unavailable", details), { cause: error });
  }
  return {
    async run() {
      signal.throwIfAborted();
      writeFileSync(go, "");
      const cancel = () => writeFileSync(stop, "");
      signal.addEventListener("abort", cancel, { once: true });
      try {
        const result = await Promise.race([finished, delay(durationMs + NATIVE_DRAG.dragTimeoutMs, null, { ref: false })]);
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
