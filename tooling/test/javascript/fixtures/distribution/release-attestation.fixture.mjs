/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const releaseAttestationCases = {
  distributionAttestationMatrix: { lineSeparator: "\n" },

  distributionAttestationVerification: {
    attestationExecutable: /** @type {const} */ ("gh"),
    commandStartIndex: 0,
    commandPrefixLength: 2,
    attestationCommandPrefix: () => ["attestation", "verify"],
    repositoryOption: "--repo",
    signerWorkflowOption: "--signer-workflow",
    sourceDigestOption: "--source-digest",
    sourceRefOption: "--source-ref",
    digestAlgorithmOption: "--digest-alg",
    hostedRunnerRequirement: "--deny-self-hosted-runners",
    outputFormatOption: "--format",
    jsonOutputFormat: /** @type {const} */ ("json"),
    predicateTypeOption: "--predicate-type",
    predicate: () => ({}),
    components: () => [],
    lastCallIndex: -1,
    missingFirstArtifactIndex: 1,
    missingRunId: ""
  }
};
