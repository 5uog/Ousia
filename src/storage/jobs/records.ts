/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SQLOutputValue } from "node:sqlite";
import { JOB_STATES } from "../../config/jobs/contract";
import type { ArtifactReference, JobRecord } from "../../config/jobs/contract";
import { isErrorId, isJobId, isJobManifest } from "../../config/jobs/validation";
import { isWorkerProgress } from "../../config/runtime/validation";
import { SHA256_PATTERN } from "../../config/storage/contract";
import { ApplicationFailure } from "../../config/shared/messages/failure";

export function invalidJob(): never {
  throw new ApplicationFailure({ id: "error.job.state" });
}

export function jobOf(row: Record<string, SQLOutputValue>): JobRecord {
  const { id, state, manifest: raw, request_id: requestId, progress: rawProgress, error_id: error, artifact_id: artifactId, artifact_sha256: sha256, artifact_size: sizeBytes, updated_at: updatedAt } = row;
  const status = JOB_STATES.find((value) => value === state);
  if (!isJobId(id) || !status || typeof raw !== "string" || (requestId !== null && !isJobId(requestId)) || (error !== null && !isErrorId(error)) || typeof updatedAt !== "string") invalidJob();
  const manifest: unknown = JSON.parse(raw);
  if (!isJobManifest(manifest) || manifest.jobId !== id || manifest.createdAt !== row.created_at) invalidJob();
  if (rawProgress !== null && typeof rawProgress !== "string") invalidJob();
  const progress: unknown = rawProgress === null ? null : JSON.parse(rawProgress);
  if (progress !== null && !isWorkerProgress(progress)) invalidJob();
  let artifact: ArtifactReference | null = null;
  if (artifactId !== null) {
    if (!isJobId(artifactId) || typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256) || typeof sizeBytes !== "number" || !Number.isSafeInteger(sizeBytes) || sizeBytes < 0) invalidJob();
    artifact = { id: artifactId, sha256, sizeBytes };
  }

  if ((status === "completed") !== (artifact !== null) || (status === "failed") !== (error !== null)) invalidJob();
  return { id, state: status, manifest, requestId, progress, error, artifact, updatedAt };
}
