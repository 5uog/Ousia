/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { DatabaseSync } from "node:sqlite";
import { JOB_ARTIFACT } from "../../constants/jobs";
import { isActiveJob } from "../../config/jobs/schemas/contract";
import type { JobArtifact, JobManifest, JobRecord, JobState } from "../../config/jobs/schemas/contract";
import { isJobArtifact, isJobId } from "../../config/jobs/schemas/validation";
import type { CalculationResult, WorkerProgress } from "../../config/runtime/schemas/contract";
import type { ErrorId } from "../../config/shared/messages/types";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import queries from "../database/queries/statements.json";
import { transaction } from "../database/transaction";
import { recordOf } from "../files/records";
import type { Catalog } from "../files/catalog";
import { jobOf, invalidJob } from "./records";

export function createJobStore(database: DatabaseSync, files: Catalog, root: () => string) {
  const now = () => new Date().toISOString();

  function get(id: string): JobRecord {
    const row = database.prepare(queries.getJob).get(id);
    if (!row) invalidJob();
    return jobOf(row);
  }

  function list() {
    return database.prepare(queries.listJobs).all().map(jobOf);
  }

  function active() {
    return database.prepare(queries.activeJobs).all().map((row) => {
      if (!isJobId(row.id)) invalidJob();
      return get(row.id);
    });
  }

  function changed(changes: number | bigint, id: string): JobRecord {
    if (Number(changes) !== 1) invalidJob();
    return get(id);
  }

  function insert(manifest: JobManifest): JobRecord {
    if (manifest.outputRoot !== root()) invalidJob();
    return changed(database.prepare(queries.insertJob).run(manifest.jobId, JSON.stringify(manifest), manifest.createdAt, manifest.createdAt).changes, manifest.jobId);
  }

  function next(): JobRecord | null {
    const row = database.prepare(queries.nextJob).get();
    if (!row) return null;

    if (!isJobId(row.id)) invalidJob();
    return get(row.id);
  }

  function begin(id: string, requestId: string): JobRecord {
    return changed(database.prepare(queries.beginJob).run(requestId, now(), id).changes, id);
  }

  function progress(id: string, value: WorkerProgress): JobRecord {
    return changed(database.prepare(queries.progressJob).run(JSON.stringify(value), now(), id).changes, id);
  }

  function transition(id: string, from: JobState, to: JobState, error: ErrorId | null = null): JobRecord {
    return changed(database.prepare(queries.finishJob).run(to, error, now(), id, from).changes, id);
  }

  function readArtifact(job: JobRecord, fileId: string): JobArtifact {
    const record = files.get(fileId);
    if (record.kind !== JOB_ARTIFACT.kind || record.origin !== job.id) throw new ApplicationFailure({ id: "error.job.output" });

    const value: unknown = JSON.parse(files.read(fileId).toString("utf8"));
    if (!isJobArtifact(value) || JSON.stringify(value.manifest) !== JSON.stringify(job.manifest)) throw new ApplicationFailure({ id: "error.job.output" });
    return value;
  }

  function commitResult(id: string, result: CalculationResult): JobRecord {
    const job = get(id);
    if (job.state !== "running" || job.manifest.outputRoot !== root()) invalidJob();

    const artifact: JobArtifact = { manifest: job.manifest, result };
    if (!isJobArtifact(artifact)) throw new ApplicationFailure({ id: "error.job.output" });

    const file = files.commit({ kind: JOB_ARTIFACT.kind, origin: id, data: Buffer.from(JSON.stringify(artifact), "utf8") });
    readArtifact(job, file.id);
    return changed(database.prepare(queries.completeJob).run(file.id, now(), id).changes, id);
  }

  function result(id: string): JobArtifact {
    const job = get(id);
    if (job.state !== "completed" || !job.artifact) throw new ApplicationFailure({ id: "error.job.output" });
    return readArtifact(job, job.artifact.id);
  }

  function remove(id: string): boolean {
    transaction(database, () => {
      const job = get(id);
      if (isActiveJob(job.state)) invalidJob();

      const records = database.prepare(queries.allJobFiles).all(JOB_ARTIFACT.kind, id).map(recordOf);
      if (job.artifact && !records.some((file) => file.id === job.artifact?.id)) invalidJob();
      if (Number(database.prepare(queries.deleteJob).run(id).changes) !== 1) invalidJob();

      for (const file of records) files.scheduleDeletion(file);
    });
    files.recoverDeletions();
    return true;
  }

  function recover() {
    for (const job of active()) {
      if (job.state === "queued") continue;
      if (job.state === "cancel_requested") {
        transition(job.id, job.state, "cancelled");
        continue;
      }

      const candidates = database.prepare(queries.jobFiles).all(JOB_ARTIFACT.kind, job.id);
      const candidate = candidates[0];
      if (candidates.length === 1 && candidate && isJobId(candidate.id)) {
        try {
          readArtifact(job, candidate.id);
        } catch {
          transition(job.id, "running", "failed", "error.job.output");
          continue;
        }

        changed(database.prepare(queries.completeJob).run(candidate.id, now(), job.id).changes, job.id);
      } else transition(job.id, "running", "failed", candidates.length ? "error.job.output" : "error.job.interrupted");
    }
  }

  return { get, list, active, insert, next, begin, progress, transition, commitResult, result, remove, recover };
}
