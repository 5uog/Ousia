/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TEST_ROOT } from "../../../../repository/config/paths.mjs";

export const releaseFixture = Object.freeze({
  licenceContract: "src/config/app/data/licensing.json",
  dockerBuildContract: `${TEST_ROOT}/docker/data/compose-build.json`,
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
