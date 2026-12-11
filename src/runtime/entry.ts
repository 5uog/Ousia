/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHA256_DIGEST } from "../config/shared/identity";

import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { WORKER } from "../config/runtime/contract";
import type { CalculationInput, CalculationResult, WorkerProgress } from "../config/runtime/contract";
import { ApplicationFailure } from "../config/shared/messages/failure";
import { decodeEvent, encodeRequest } from "./protocol";

export function createRuntime(executable: string) {
  const active = new Map<() => void, Promise<CalculationResult>>();
  let closed = false;

  function identity(): string {
    try {
      return createHash(SHA256_DIGEST.algorithm).update(readFileSync(executable)).digest(SHA256_DIGEST.encoding);
    } catch {
      throw new ApplicationFailure({ id: "error.runtime.process" });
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

      child.once("error", () => fail(new ApplicationFailure({ id: "error.runtime.process" })));
      child.stdin.on("error", () => fail(new ApplicationFailure({ id: "error.runtime.process" })));

      child.stderr.resume();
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
            if (event.kind === "error") {
              fail(new ApplicationFailure({ id: `error.runtime.${event.code}` as const }));
              return;
            }

            if (event.kind === "result") {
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
          fail(error instanceof ApplicationFailure ? error : new ApplicationFailure({ id: "error.runtime.protocol" }));
        }
      });

      child.once("close", (code) => {
        finished = true;
        active.delete(cancel);

        if (cancelled) reject(new ApplicationFailure({ id: "error.runtime.cancelled" }));
        else if (failure) reject(failure);
        else if (code !== 0) reject(new ApplicationFailure({ id: "error.runtime.process" }));
        else if (buffer.length || !result) reject(new ApplicationFailure({ id: "error.runtime.protocol" }));
        else resolve(result);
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
