/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { CalculationInput, CalculationResult, WorkerProgress } from "../runtime/schemas/contract";
import type { ErrorId } from "../shared/messages/types";

export const JOB_STATES = ["queued", "running", "cancel_requested", "completed", "failed", "cancelled"] as const;
export type JobState = (typeof JOB_STATES)[number];
export type JobOutcome = Extract<JobState, "completed" | "failed">;

export const JOB_RESOURCES = Object.freeze({ processes: 1 } as const);

export const JOB_ARTIFACT = Object.freeze({ schema: 1, kind: "calculation-result" } as const);
export type JobManifest = Readonly<{
  schema: typeof JOB_ARTIFACT.schema;
  jobId: string;
  createdAt: string;
  input: CalculationInput;
  outputRoot: string;
  engineSha256: string;
  protocolVersion: string;
  resources: typeof JOB_RESOURCES
}>;

export type JobArtifact = Readonly<{
  manifest: JobManifest;
  result: CalculationResult
}>;

export type ArtifactReference = Readonly<{
  id: string;
  sha256: string;
  sizeBytes: number
}>;

export type JobRecord = Readonly<{
  id: string;
  state: JobState;
  manifest: JobManifest;
  requestId: string | null;
  progress: WorkerProgress | null;
  error: ErrorId | null;
  artifact: ArtifactReference | null;
  updatedAt: string
}>;

export function isActiveJob(state: JobState): boolean {
  return state === "queued" || state === "running" || state === "cancel_requested";
}
