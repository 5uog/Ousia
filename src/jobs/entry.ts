/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { randomUUID } from "node:crypto";
import { JOB_ARTIFACT } from "../constants/jobs";
import { JOB_RESOURCES } from "../config/jobs/resources";
import type { JobManifest, JobOutcome, JobRecord } from "../config/jobs/schemas/contract";
import { WORKER_VERSION } from "../constants/worker";
import type { CalculationInput, CalculationResult } from "../config/runtime/schemas/contract";
import { isCalculationInput } from "../config/runtime/schemas/validation";
import { ApplicationFailure, failureDetailOf } from "../config/shared/messages/failure";
import type { ErrorId, LogId, Message } from "../config/shared/messages/types";
import type { Runtime } from "../runtime/entry";
import type { Storage } from "../storage/entry";
import { failureId } from "./failure";

export function createJobs(storage: Storage, runtime: Runtime, notify: () => void, report: (id: ErrorId, detail?: string) => void, record: (message: Message<LogId>) => void, outcome?: (id: string, value: JobOutcome) => void) {
  const store = storage.jobs;
  let active: {
    id: string;
    execution: ReturnType<Runtime["execute"]>;
    finished: Promise<void>
  } | null = null;
  let closed = false;
  let scheduled = false;

  function failed(job: JobRecord, error: unknown) {
    const id = failureId(error);
    const transitioned = job.state === "queued" || job.state === "running";
    if (transitioned) store.transition(job.id, job.state, "failed", id);

    report(id, failureDetailOf(error));
    notify();
    if (transitioned) outcome?.(job.id, "failed");
  }

  function settle(id: string, result: CalculationResult | null, error?: unknown) {
    const job = store.get(id);
    if (job.state === "cancel_requested") {
      store.transition(id, job.state, "cancelled");
      record({ id: "log.job.cancelled" });
      notify();
    } else if (job.state === "running") {
      try {
        if (result === null) throw error;

        store.commitResult(id, result);
      } catch (failure) {
        failed(store.get(id), failure);
        return;
      }

      record({ id: "log.job.completed" });
      notify();
      outcome?.(id, "completed");
    }
  }

  function pump() {
    scheduled = false;
    if (closed || active) return;

    const job = store.next();
    if (!job) return;

    const id = job.id;

    try {
      if (job.manifest.outputRoot !== storage.fileRoot()) throw new ApplicationFailure({ id: "error.job.output" });
      if (job.manifest.protocolVersion !== WORKER_VERSION) throw new ApplicationFailure({ id: "error.runtime.version" });

      const requestId = randomUUID();
      store.begin(id, requestId);
      notify();

      const execution = runtime.execute(requestId, job.manifest.input, job.manifest.engineSha256, (value) => {
        if (store.get(id).state !== "running") return;

        store.progress(id, value);
        notify();
      });

      const finished = execution.promise.then((result) => settle(id, result), (error: unknown) => settle(id, null, error)).catch((error: unknown) => {
        report(failureId(error), failureDetailOf(error));
      }).finally(() => {
        active = null;
        schedule();
      });

      active = { id, execution, finished };
    } catch (error) {
      failed(store.get(id), error);
      schedule();
    }
  }

  function schedule() {
    if (closed || scheduled || active) return;

    scheduled = true;
    queueMicrotask(() => {
      try {
        pump();
      } catch (error) {
        report(failureId(error), failureDetailOf(error));
      }
    });
  }

  function submit(input: CalculationInput): JobRecord {
    if (closed) throw new ApplicationFailure({ id: "error.runtime.closed" });
    if (!isCalculationInput(input)) throw new ApplicationFailure({ id: "error.invalid.request" });

    const manifest: JobManifest = {
      schema: JOB_ARTIFACT.schema,
      jobId: randomUUID(),
      createdAt: new Date().toISOString(),
      input: { ...input },
      outputRoot: storage.fileRoot(),
      engineSha256: runtime.identity(),
      protocolVersion: WORKER_VERSION,
      resources: { ...JOB_RESOURCES }
    };
    const job = store.insert(manifest);

    record({ id: "log.job.submitted" });
    notify();
    schedule();
    return job;
  }

  function cancel(id: string): JobRecord {
    const job = store.get(id);
    if (job.state === "queued") {
      const result = store.transition(id, job.state, "cancelled");
      record({ id: "log.job.cancelled" });

      notify();
      return result;
    }

    if (job.state === "running") {
      const result = store.transition(id, job.state, "cancel_requested");

      if (active?.id === id) active.execution.cancel();

      notify();
      return result;
    }
    return job;
  }

  function remove(id: string): boolean {
    if (active?.id === id) throw new ApplicationFailure({ id: "error.job.state" });

    try {
      return store.remove(id);
    } finally {
      notify();
    }
  }

  return {
    start: schedule,
    list: store.list,
    result: store.result,
    submit,
    cancel,
    remove,
    async close() {
      closed = true;
      const running = active;
      try {
        if (running) cancel(running.id);
      } finally {
        await runtime.close();
        if (running) await running.finished;
      }
    }
  };
}

export type Jobs = ReturnType<typeof createJobs>;
