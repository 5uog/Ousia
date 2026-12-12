/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TEST_ROOT } from "../../../tooling/shared/repository/config/paths.mjs";

export const releaseFixture = Object.freeze({
  licenceContract: "src/config/app/data/licensing.json",
  dockerBuildContract: `${TEST_ROOT}/docker/fixtures/data/compose-build.json`,
  productName: "Ousia",
  bomFormat: "CycloneDX",
  specVersion: "1.6",
  documentVersion: 1,
  component: { application: "application", file: "file" },
  hashAlgorithm: "SHA-256",
  property: { platform: "ousia:platform", architecture: "ousia:architecture", evidence: "ousia:distribution-evidence", size: "ousia:bytes" },
  installerEvidence: "installer",
  targetCount: 5,
  unsignedAssetCount: 11,
  signedAssetCount: 22,

  scope: { bundle: "ousia-release-", publication: "ousia-publication-", signing: "ousia-signing-" },
  input: "input",
  output: "output",
  collection: "collection",
  inputPrefix: "release-input-",
  wrongVersion: "0.0.0",
  wrongDigest: "0".repeat(64),
  wrongSchema: "unknown",
  changedContent: "changed",
  modifiedContent: "modified",
  extraFile: "unexpected",
  invalidSignature: "invalid",
  emptyFile: "empty-resource",
  emptyDigest: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",

  keyAlgorithm: "ed25519",
  privateKeyFormat: Object.freeze({ format: "pem", type: "pkcs8" }),
  publicKeyFormat: Object.freeze({ format: "pem", type: "spki" }),
  signatureEncoding: "base64"
});

export const releaseComparisonFixture = Object.freeze({
  body: "\n## Changes\n\n- Example change.\n",
  tags: ["v0.1.1-rc.4.9", "v0.1.1-rc.4.10", "v0.1.0", "v0.1.1-rc.4.11", "v0.1.1-rc.4.2", "v0.0.0", "v0.1.1", "v0.1.2-rc.1", "v0.2.0", "v0.1.1-rc.04", "0.1.1-rc.4.12", "unrelated"],
  cases: [
    { version: "0.1.1-rc.4.11", firstVersion: "0.1.1-rc.4.11", prerelease: true, previous: "v0.1.1-rc.4.10" },
    { version: "0.1.1-rc.4.11", firstVersion: "0.1.1-rc.4.10", prerelease: true, previous: "v0.1.1-rc.4.9" },
    { version: "0.1.1", firstVersion: "0.1.1", prerelease: false, previous: "v0.1.0" },
    { version: "0.1.1-rc.1", firstVersion: "0.1.1-rc.1", prerelease: true, previous: "v0.1.0" },
    { version: "0.1.2-rc.1", firstVersion: "0.1.2-rc.1", prerelease: true, previous: "v0.1.1" },
    { version: "0.0.0", firstVersion: "0.0.0", prerelease: false, previous: null }
  ],
  initialTags: ["v0.0.0"],
  footer: "\n\n---\n\n**Full Changelog**: https://github.com/5uog/Ousia/compare/"
});
