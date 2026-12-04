/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { spawn } from "node:child_process";
import { randomUUID } from "node:crypto";
import { WORKER } from "../config/runtime/contract";
import type { CalculationInput, CalculationResult, WorkerProgress } from "../config/runtime/contract";
import { ApplicationFailure } from "../config/shared/messages/failure";
import type { ErrorId } from "../config/shared/messages/types";
import { decodeEvent, encodeRequest } from "./protocol";

export function createRuntime(executable: string) {
  const active = new Set<() => void>();
  let closed = false;
  function execute(input: CalculationInput, progress: (value: WorkerProgress) => void) {
    if (closed) throw new ApplicationFailure({ id: "error.runtime.closed" });
    const id = randomUUID();
    const child = spawn(executable, [], { shell: false, windowsHide: true, stdio: ["pipe", "pipe", "pipe"] });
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
    active.add(cancel);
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
              fail(new ApplicationFailure({ id: `error.runtime.${event.code}` as ErrorId }));
              return;
            }
            if (event.kind === "result") {
              if (previous?.total === null || !previous || previous.processed !== previous.total) throw new ApplicationFailure({ id: "error.runtime.protocol" });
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
    return { requestId: id, promise, cancel };
  }
  return { execute, close() {
    closed = true;
    for (const cancel of active) cancel();
  } };
}
export type Runtime = ReturnType<typeof createRuntime>;
