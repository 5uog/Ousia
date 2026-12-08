/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, createReadStream, openSync, writeFileSync } from "node:fs";
import { pipeline } from "node:stream/promises";
import { createGunzip } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";
import { CAPTURE, CDP } from "../config/contract.mjs";
import { STORAGE } from "../config/storage.mjs";
import messages from "../../messages/src/catalog.cjs";
import { diagnostic } from "./files.mjs";

/** @param {Pick<Electron.WebContents["debugger"], "sendCommand">} debuggerApi @param {string} handle @param {string} path */
export async function saveTraceStream(debuggerApi, handle, path) {
  let bytes = 0, decodedBytes = 0, eof = false, failure = null;
  let descriptor;
  try {
    descriptor = openSync(path, "wx");
    while (!eof) {
      const chunk = await debuggerApi.sendCommand(CDP.streamRead, { handle, size: CDP.streamChunkBytes });
      if (typeof chunk?.data !== "string" || typeof chunk.eof !== "boolean" || (chunk.data && chunk.base64Encoded !== true) || (!chunk.data && !chunk.eof)) throw new Error(messages.errorText("tooling.render_measure.invalid", CDP.streamRead));
      const value = Buffer.from(chunk.data, "base64");
      writeFileSync(descriptor, value);
      bytes += value.length;
      eof = chunk.eof;
    }
  } catch (error) {
    failure = diagnostic(error);
  } finally {
    if (descriptor !== undefined) closeSync(descriptor);
    try {
      await debuggerApi.sendCommand(CDP.streamClose, { handle });
    } catch (error) {
      failure ??= diagnostic(error);
    }
  }
  if (eof && bytes > 0) {
    try {
      await pipeline(createReadStream(path), createGunzip(), async (source) => {
        for await (const chunk of source) decodedBytes += chunk.length;
      });
    } catch (error) {
      failure ??= diagnostic(error);
    }
  } else failure ??= { message: messages.errorText("tooling.render_measure.invalid", path) };
  return { bytes, decodedBytes, eof, failure };
}

/** @param {Pick<Electron.WebContents["debugger"], "on" | "removeListener" | "sendCommand">} debuggerApi @param {string} path @param {string[]} categories @param {number} bufferKb @param {any[]} samples */
export async function startTrace(debuggerApi, path, categories, bufferKb, samples) {
  let failure, complete, resolveComplete;
  const completed = new Promise((resolve) => {
    resolveComplete = resolve;
  });
  const message = (_event, method, params) => {
    if (method === CDP.traceUsage) samples.push({
      timeNs: process.hrtime.bigint().toString(),
      usage: { percentage: params.percentFull ?? params.value, value: params.eventCount ?? null }
    });
    if (method === CDP.traceComplete) {
      complete = params;
      resolveComplete();
    }
  };
  debuggerApi.on("message", message);
  try {
    await debuggerApi.sendCommand(CDP.traceStart, {
      transferMode: CDP.traceTransfer,
      streamFormat: CDP.traceFormat,
      streamCompression: CDP.traceCompression,
      bufferUsageReportingInterval: CAPTURE.sampleMs,
      traceConfig: { recordMode: CDP.traceRecordMode, traceBufferSizeInKb: bufferKb, includedCategories: categories, excludedCategories: CDP.traceExcludedCategories, ...(categories.includes(CDP.memoryCategory) ? {
        memoryDumpConfig: {
          triggers: [
            { mode: CDP.memoryDumpMode, periodicIntervalMs: CAPTURE.sampleMs }
          ]
        }
      } : {}) }
    });
  } catch (error) {
    debuggerApi.removeListener("message", message);
    throw error;
  }
  return async () => {
    const timeout = new AbortController();
    try {
      const done = (async () => {
        await debuggerApi.sendCommand(CDP.traceEnd);
        await completed;
        return true;
      })();
      const ended = await Promise.race([done, delay(STORAGE.traceCompletionMs, false, { signal: timeout.signal, ref: false })]);
      if (!ended) failure ??= { message: messages.errorText("tooling.render_measure.unavailable", CDP.traceComplete) };
    } catch (error) {
      failure ??= diagnostic(error);
    } finally {
      timeout.abort();
      debuggerApi.removeListener("message", message);
    }
    let result = null;
    if (typeof complete?.stream === "string" && complete.stream) {
      result = await saveTraceStream(debuggerApi, complete.stream, path);
      failure ??= result.failure;
    } else failure ??= { message: messages.errorText("tooling.render_measure.unavailable", CDP.traceComplete) };
    if (complete?.traceFormat !== CDP.traceFormat || complete?.streamCompression !== CDP.traceCompression) failure ??= { message: messages.errorText("tooling.render_measure.invalid", CDP.traceComplete) };
    if (complete?.dataLossOccurred === true) failure ??= { message: messages.errorText("tooling.render_measure.trace_loss") };
    else if (complete?.dataLossOccurred !== false) failure ??= { message: messages.errorText("tooling.render_measure.unavailable", CDP.traceComplete) };
    const dataLoss = Boolean(failure) || complete?.dataLossOccurred !== false;
    return { bytes: result?.bytes ?? 0, decodedBytes: result?.decodedBytes ?? 0, dataLoss, complete: !dataLoss && result?.eof === true, protocolCompletion: complete ?? null, failure: failure ?? null };
  };
}
