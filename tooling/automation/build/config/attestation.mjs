/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RELEASE_SOURCE } from "../../../shared/repository/config/manifest.mjs";
import { ARTIFACT_DIGEST, RELEASE_PUBLICATION } from "./release.mjs";

const { repository } = RELEASE_PUBLICATION;

export const RELEASE_ATTESTATION = Object.freeze({
  repository,
  workflow: `${repository}/.github/workflows/release.yml`,
  runOrigin: `${RELEASE_SOURCE.webOrigin}/${repository}/actions/runs`,
  attemptSegment: "attempts",
  runIdPattern: /^[1-9]\d*$/u,
  matrixCommand: "workflow-attestation-matrix",
  matrixOutput: "matrix",
  predicate: { provenance: "https://slsa.dev/provenance/v1", sbom: "https://cyclonedx.org/bom" },
  cli: {
    command: "gh",
    verify: ["attestation", "verify"],
    repository: "--repo",
    workflow: "--signer-workflow",
    sourceDigest: "--source-digest",
    sourceRef: "--source-ref",
    predicate: "--predicate-type",
    algorithm: ["--digest-alg", ARTIFACT_DIGEST.algorithm],
    runner: "--deny-self-hosted-runners",
    format: ["--format", "json"],
    query: "--jq",
    result: "map(.verificationResult | {runInvocationURI: .signature.certificate.runInvocationURI, subjects: .statement.subject, predicate: .statement.predicate})",
    limitArgument: "--limit",
    limit: 30
  },
  // The pinned action accepts predicates up to 16 MiB. Allow the CLI's bounded result set and JSON overhead.
  predicateMaxBytes: 16 * 1024 * 1024
});
