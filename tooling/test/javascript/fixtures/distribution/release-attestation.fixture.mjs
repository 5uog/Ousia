/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const releaseAttestationCases = {
  distributionAttestationMatrix: { split: "\n" },

  distributionAttestationVerification: {
    expectedCommand: /** @type {const} */ ("gh"),
    slice: 0,
    sliceSecond: 2,
    expectedSlice: () => ["attestation", "verify"],
    indexOf: "--repo",
    indexOfSignerWorkflow: "--signer-workflow",
    indexOfSourceDigest: "--source-digest",
    indexOfSourceRef: "--source-ref",
    indexOfDigestAlg: "--digest-alg",
    includes: "--deny-self-hosted-runners",
    indexOfFormat: "--format",
    expectedValue: /** @type {const} */ ("json"),
    indexOfPredicateType: "--predicate-type",
    predicate: () => ({}),
    components: () => [],
    at: -1,
    sliceValue1: 1,
    gITHUBRUNID: ""
  }
};
