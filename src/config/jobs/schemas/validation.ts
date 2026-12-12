/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { exactRecord } from "../../shared/validation";
import { UUID_PATTERN, SHA256_PATTERN } from "../../../constants/identity";
import { isCalculationInput, isCalculationResult, matchesCalculationResult } from "../../runtime/schemas/validation";
import { JOB_ARTIFACT } from "../../../constants/jobs";
import { JOB_RESOURCES } from "../resources";
import type { JobManifest, JobArtifact } from "./contract";
import diagnostic from "../../shared/messages/data/diagnostic-en.json";
import type { ErrorId } from "../../shared/messages/types";

export function isJobId(value: unknown): value is string {
  return typeof value === "string" && UUID_PATTERN.test(value);
}

export function isErrorId(value: unknown): value is ErrorId {
  return typeof value === "string" && value.startsWith("error.") && Object.hasOwn(diagnostic, value);
}

export function isJobManifest(value: unknown): value is JobManifest {
  return exactRecord(value, ["schema", "jobId", "createdAt", "input", "outputRoot", "engineSha256", "protocolVersion", "resources"]) && value.schema === JOB_ARTIFACT.schema && isJobId(value.jobId) && typeof value.createdAt === "string" && Number.isFinite(Date.parse(value.createdAt)) && isCalculationInput(value.input) && typeof value.outputRoot === "string" && value.outputRoot.length > 0 && typeof value.engineSha256 === "string" && SHA256_PATTERN.test(value.engineSha256) && typeof value.protocolVersion === "string" && /^[1-9][0-9]*$/u.test(value.protocolVersion) && exactRecord(value.resources, ["processes"]) && value.resources.processes === JOB_RESOURCES.processes;
}

export function isJobArtifact(value: unknown): value is JobArtifact {
  if (!exactRecord(value, ["manifest", "result"]) || !isJobManifest(value.manifest) || !isCalculationResult(value.result)) return false;

  const { input } = value.manifest;
  return matchesCalculationResult(input, value.result);
}
