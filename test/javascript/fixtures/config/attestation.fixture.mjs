/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const attestationFixture = Object.freeze({
  environment: { GITHUB_REPOSITORY: "5uog/Ousia", GITHUB_SHA: "a".repeat(40), GITHUB_REF: "refs/heads/main", GITHUB_RUN_ID: "123456789" },
  workflow: "5uog/Ousia/.github/workflows/release.yml",
  runInvocationURI: "https://github.com/5uog/Ousia/actions/runs/123456789/attempts/1",
  wrongRunInvocationURI: "https://github.com/5uog/Ousia/actions/runs/1234567890/attempts/1",
  malformedRunInvocationURI: "https://github.com/5uog/Ousia/actions/runs/123456789/attempts/1/extra",
  signedDirectory: "build-artifacts/release-signed",
  predicate: { provenance: "https://slsa.dev/provenance/v1", sbom: "https://cyclonedx.org/bom" },
  installerCount: 6
});
