/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { WORKER_KIND } from "../constants/worker";
import { DIAGNOSTIC_LIMIT } from "../config/event-stream/logging";

import { SHA256_DIGEST } from "../constants/identity";

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { WORKER } from "../config/runtime/policy";
import type { CalculationInput, CalculationResult, WorkerProgress } from "../config/runtime/schemas/contract";
import { ApplicationFailure, diagnosticOf, failureDetailOf, safeDiagnostic } from "../config/shared/messages/failure";
import { decodeEvent, encodeRequest } from "./protocol";

export function createRuntime(executable: string) {
  const active = new Map<() => void, Promise<CalculationResult>>();
  let closed = false;

  function identity(): string {
    try {
      return createHash(SHA256_DIGEST.algorithm).update(readFileSync(executable)).digest(SHA256_DIGEST.encoding);
    } catch (error) {
      throw new ApplicationFailure({ id: "error.runtime.process" }, safeDiagnostic(diagnosticOf(error)));
    }
  }

  function execute(id: string, input: CalculationInput, expectedIdentity: string, progress: (value: WorkerProgress) => void) {
    if (closed) throw new ApplicationFailure({ id: "error.runtime.closed" });
    if (identity() !== expectedIdentity) throw new ApplicationFailure({ id: "error.job.engine" });

    const child = spawn(executable, [], {
      shell: false,
      windowsHide: true,
      stdio: ["pipe", "pipe", "pipe"]
    });
    let cancelled = false;
    let finished = false;
    let failure: ApplicationFailure | undefined;
    let result: CalculationResult | undefined;
    let buffer = "";
    let stderr = "";
    let previous: WorkerProgress | undefined;

    const cancel = () => {
      if (finished || cancelled) return;

      cancelled = true;
      child.kill();
    };

    const promise = new Promise<CalculationResult>((resolve, reject) => {
      function fail(error: ApplicationFailure) {
        failure ??= error;
        child.kill();
      }

      child.once("error", (error) => fail(new ApplicationFailure({ id: "error.runtime.process" }, safeDiagnostic(diagnosticOf(error)))));
      child.stdin.on("error", (error) => fail(new ApplicationFailure({ id: "error.runtime.process" }, safeDiagnostic(diagnosticOf(error)))));

      child.stderr.setEncoding("utf8");
      child.stderr.on("data", (chunk: string) => {
        stderr = (stderr + chunk).slice(-DIAGNOSTIC_LIMIT);
      });
      child.stdout.setEncoding("utf8");

      child.stdout.on("data", (chunk: string) => {
        if (cancelled || failure) return;

        try {
          buffer += chunk;
          let newline = buffer.indexOf("\n");

          while (newline >= 0) {
            const line = buffer.slice(0, newline);
            buffer = buffer.slice(newline + 1);
            if (Buffer.byteLength(line) + 1 > WORKER.maxFrameBytes || result) throw new ApplicationFailure({ id: "error.runtime.protocol" });

            const event = decodeEvent(line, id, input);
            if (event.kind === WORKER_KIND.error) {
              fail(new ApplicationFailure({ id: `error.runtime.${event.code}` as const }));
              return;
            }

            if (event.kind === WORKER_KIND.result) {
              if (!previous || (previous.total !== null && previous.processed !== previous.total)) throw new ApplicationFailure({ id: "error.runtime.protocol" });
              result = event.value;
            } else {
              if (previous && (event.value.processed < previous.processed || (previous.total !== null && event.value.total !== previous.total))) throw new ApplicationFailure({ id: "error.runtime.protocol" });
              previous = event.value;
              progress(event.value);
            }

            newline = buffer.indexOf("\n");
          }

          if (Buffer.byteLength(buffer) >= WORKER.maxFrameBytes) throw new ApplicationFailure({ id: "error.runtime.protocol" });
        } catch (error) {
          fail(error instanceof ApplicationFailure ? error : new ApplicationFailure({ id: "error.runtime.protocol" }, safeDiagnostic(diagnosticOf(error))));
        }
      });

      child.once("close", (code, signal) => {
        finished = true;
        active.delete(cancel);

        if (cancelled) reject(new ApplicationFailure({ id: "error.runtime.cancelled" }));
        else if (failure || code !== 0 || buffer.length || !result) {
          const error = failure ?? new ApplicationFailure({ id: code !== 0 ? "error.runtime.process" : "error.runtime.protocol" });
          const termination = code !== 0 ? JSON.stringify({ code, signal }) : undefined;
          const detail = [failureDetailOf(error), termination, safeDiagnostic(stderr)].filter(Boolean).join("\n");
          reject(new ApplicationFailure(error.error, detail || undefined));
        } else resolve(result);
      });
      child.stdin.end(encodeRequest(id, input), "utf8");
    });

    active.set(cancel, promise);
    return { requestId: id, promise, cancel };
  }

  return {
    identity,
    execute,
    async close() {
      closed = true;

      const handles = [...active.entries()];
      for (const [cancel] of handles) cancel();
      await Promise.allSettled(handles.map(([, promise]) => promise));
    }
  };
}

export type Runtime = ReturnType<typeof createRuntime>;

export { runSystemTool, runUpdateTool } from "./system-tool";
