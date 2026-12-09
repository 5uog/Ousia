/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const nativeSigningFixture = Object.freeze({
  scope: "ousia-native-signing-",
  windows: { scheme: "authenticode", thumbprint: "A".repeat(40) },
  mac: { scheme: "developer-id", team: "AB12CD34EF", application: "Developer ID Application: Example (AB12CD34EF)", installer: "Developer ID Installer: Example (AB12CD34EF)" },
  linux: { scheme: "ed25519" },
  wrongThumbprint: "B".repeat(40),
  nativeLibrary: "library.dll",
  nestedModule: "module.node",
  ignoredFile: "document.txt"
});
