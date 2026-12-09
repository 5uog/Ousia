/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SBOM = Object.freeze({
  format: "CycloneDX",
  specVersion: "1.6",
  documentVersion: 1,
  suffix: ".cdx.json",
  archive: "app.asar",
  archiveListing: Object.freeze({ isPack: false }),
  hashAlgorithm: "SHA-256",
  digestPattern: /^[a-f0-9]{64}$/u,
  property: { platform: "ousia:platform", arch: "ousia:architecture", scope: "ousia:dependency-scope", evidence: "ousia:distribution-evidence", size: "ousia:bytes" },
  evidence: { archive: "asar-package-manifest", runtime: "electron-runtime", native: "native-worker-graph", lock: "lockfile-only", file: "unpacked-distribution", installer: "installer" }
});
