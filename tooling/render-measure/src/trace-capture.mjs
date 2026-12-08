/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { closeSync, openSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { setTimeout as delay } from "node:timers/promises";
import { CAPTURE, CDP } from "../config/contract.mjs";
import { STORAGE } from "../config/storage.mjs";
import messages from "../../messages/src/catalog.cjs";
import { diagnostic } from "./files.mjs";

/** @param {string} path @param {number} limit */
export function openTraceWriter(path, limit) {
  if (!Number.isSafeInteger(limit) || limit <= STORAGE.traceFooterReserveBytes * 2) throw new Error(messages.errorText("tooling.render_measure.storage_budget", path));
  const fd = openSync(path, "wx");
  let bytes = 0, decodedBytes = 0, events = 0, limited = false, closed = false;
  const write = (text) => {
    const compressed = gzipSync(text, { level: STORAGE.gzipLevel });
    if (bytes + compressed.length > limit) throw new Error(messages.errorText("tooling.render_measure.storage_budget", path));
    writeFileSync(fd, compressed);
    bytes += compressed.length;
    decodedBytes += Buffer.byteLength(text);
  };
  try {
    write('{"traceEvents":[');
  } catch (error) {
    closeSync(fd);
    throw error;
  }
  return {
    /** @param {any[]} batch */
    append(batch) {
      if (closed || limited || !batch.length) return;
      const text = `${events ? "," : ""}${JSON.stringify(batch).slice(1, -1)}`;
      const size = Buffer.byteLength(text);
      if (decodedBytes + size + STORAGE.traceFooterReserveBytes > STORAGE.decodedTraceBytes) {
        limited = true;
        return;
      }
      const compressed = gzipSync(text, { level: STORAGE.gzipLevel });
      if (bytes + compressed.length + STORAGE.traceFooterReserveBytes > limit) {
        limited = true;
        return;
      }
      writeFileSync(fd, compressed);
      bytes += compressed.length;
      decodedBytes += size;
      events += batch.length;
    },
    /** @param {boolean} dataLoss */
    finish(dataLoss) {
      if (closed) throw new Error(messages.errorText("tooling.render_measure.invalid", path));
      try {
        write(`],"metadata":${JSON.stringify({ dataLossOccurred: dataLoss || limited, storageLimited: limited })}}`);
        return { bytes, decodedBytes, events, limited, dataLoss: dataLoss || limited };
      } finally {
        closed = true;
        closeSync(fd);
      }
    }
  };
}

/** @param {Pick<Electron.WebContents["debugger"], "on" | "removeListener" | "sendCommand">} debuggerApi @param {string} path @param {number} limit @param {string[]} categories @param {number} bufferKb @param {any[]} samples */
export async function startTrace(debuggerApi, path, limit, categories, bufferKb, samples) {
  const writer = openTraceWriter(path, limit);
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
    if (method === CDP.traceData && !failure) {
      try {
        if (!Array.isArray(params?.value)) throw new Error(messages.errorText("tooling.render_measure.invalid", CDP.traceData));
        writer.append(params.value);
      } catch (error) {
        failure = diagnostic(error);
      }
    }
  };
  debuggerApi.on("message", message);
  try {
    await debuggerApi.sendCommand(CDP.traceStart, {
      transferMode: CDP.traceTransfer,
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
    writer.finish(true);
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
    const result = writer.finish(Boolean(failure) || complete?.dataLossOccurred !== false);
    if (result.limited) failure ??= { message: messages.errorText("tooling.render_measure.storage_budget", path) };
    else if (complete?.dataLossOccurred === true) failure ??= { message: messages.errorText("tooling.render_measure.trace_loss") };
    else if (complete?.dataLossOccurred !== false) failure ??= { message: messages.errorText("tooling.render_measure.unavailable", CDP.traceComplete) };
    return { ...result, complete: !result.dataLoss, protocolCompletion: complete ?? null, failure: failure ?? null };
  };
}
