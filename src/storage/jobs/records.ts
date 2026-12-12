/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { SQLOutputValue } from "node:sqlite";
import { JOB_STATES } from "../../constants/jobs";
import type { ArtifactReference, JobRecord } from "../../config/jobs/schemas/contract";
import { isErrorId, isJobId, isJobManifest } from "../../config/jobs/schemas/validation";
import { isWorkerProgress } from "../../config/runtime/schemas/validation";
import { SHA256_PATTERN } from "../../constants/identity";
import { ApplicationFailure } from "../../config/shared/messages/failure";

export function invalidJob(): never {
  throw new ApplicationFailure({ id: "error.job.state" });
}

export function jobOf(row: Record<string, SQLOutputValue>): JobRecord {
  const { id, state, manifest: raw, request_id: rawRequestId, progress: rawProgress, error_id: rawError, artifact_id: artifactId, artifact_sha256: sha256, artifact_size: sizeBytes, updated_at: updatedAt } = row;
  const status = JOB_STATES.find((value) => value === state);
  if (!isJobId(id) || !status || typeof raw !== "string" || typeof updatedAt !== "string") invalidJob();

  const requestId = isJobId(rawRequestId) ? rawRequestId : rawRequestId === null ? null : invalidJob();
  const error = isErrorId(rawError) ? rawError : rawError === null ? null : invalidJob();

  const manifest: unknown = JSON.parse(raw);
  if (!isJobManifest(manifest) || manifest.jobId !== id || manifest.createdAt !== row.created_at) invalidJob();

  const decodedProgress: unknown = typeof rawProgress === "string" ? JSON.parse(rawProgress) : rawProgress === null ? null : invalidJob();
  const progress = isWorkerProgress(decodedProgress) ? decodedProgress : decodedProgress === null ? null : invalidJob();

  let artifact: ArtifactReference | null = null;

  if (artifactId !== null) {
    if (!isJobId(artifactId) || typeof sha256 !== "string" || !SHA256_PATTERN.test(sha256) || typeof sizeBytes !== "number" || !Number.isSafeInteger(sizeBytes) || sizeBytes < 0) invalidJob();
    artifact = { id: artifactId, sha256, sizeBytes };
  }

  if ((status === "completed") !== (artifact !== null) || (status === "failed") !== (error !== null)) invalidJob();

  return { id, state: status, manifest, requestId, progress, error, artifact, updatedAt };
}
