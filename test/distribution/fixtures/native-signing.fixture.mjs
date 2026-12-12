/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

const windows = { scheme: "authenticode", thumbprint: "A".repeat(40) };
const mac = { scheme: "developer-id", team: "AB12CD34EF", application: "Developer ID Application: Example (AB12CD34EF)", installer: "Developer ID Installer: Example (AB12CD34EF)" };

export const nativeSigningFixture = Object.freeze({
  scope: "ousia-native-signing-",
  unsigned: { scheme: "none" },
  windows,
  mac,
  windowsPolicyEnvironment: { OUSIA_WINDOWS_SIGNING_MODE: windows.scheme, OUSIA_WINDOWS_SIGNER_SHA1: windows.thumbprint },
  macPolicyEnvironment: { OUSIA_MAC_SIGNING_MODE: mac.scheme, APPLE_TEAM_ID: mac.team, OUSIA_MAC_APPLICATION_IDENTITY: mac.application, OUSIA_MAC_INSTALLER_IDENTITY: mac.installer },
  linux: { scheme: "ed25519" },
  wrongThumbprint: "B".repeat(40),
  nativeLibrary: "library.dll",
  nestedModule: "module.node",
  ignoredFile: "document.txt"
});
