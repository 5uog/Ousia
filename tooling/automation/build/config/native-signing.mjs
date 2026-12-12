/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PROCESS_POLICY } from "./process.mjs";

export const NATIVE_SIGNING = Object.freeze({
  releaseVariable: "OUSIA_NATIVE_RELEASE",
  requiredValue: "true",
  unsignedScheme: "none",
  certificateVariable: "CSC_LINK",
  schemes: { win32: "authenticode", darwin: "developer-id", linux: "ed25519" },
  windows: {
    modeVariable: "OUSIA_WINDOWS_SIGNING_MODE",
    certificateVariable: "WIN_CSC_LINK",
    thumbprintVariable: "OUSIA_WINDOWS_SIGNER_SHA1",
    thumbprint: /^[A-Fa-f0-9]{40}$/u,
    backend: "signtool",
    digest: "sha256",
    extensions: [".exe", ".dll", ".node"],
    command: BUILD_PROCESS_POLICY.command,
    arguments: BUILD_PROCESS_POLICY.args,
    query: "tooling/automation/build/scripts/powershell/windows-authentication.ps1",
    status: "Valid",
    signatureType: "Authenticode"
  },
  mac: {
    modeVariable: "OUSIA_MAC_SIGNING_MODE",
    installerCertificateVariable: "CSC_INSTALLER_LINK",
    adHoc: {
      sign: { identity: "-", hardenedRuntime: false },
      notarize: false
    },
    applicationVariable: "OUSIA_MAC_APPLICATION_IDENTITY",
    installerVariable: "OUSIA_MAC_INSTALLER_IDENTITY",
    teamVariable: "APPLE_TEAM_ID",
    team: /^[A-Z0-9]{10}$/u,
    applicationPrefix: "Developer ID Application: ",
    installerPrefix: "Developer ID Installer: ",
    entitlements: "tooling/automation/build/config/data/macos/entitlements.plist",
    notaryCredentials: [
      ["APPLE_ID", "APPLE_APP_SPECIFIC_PASSWORD", "APPLE_TEAM_ID"],
      ["APPLE_API_KEY", "APPLE_API_KEY_ID", "APPLE_API_ISSUER"],
      ["APPLE_KEYCHAIN_PROFILE"]
    ],
    codesign: {
      command: "codesign",
      verify: ["--verify", "--strict"],
      deep: "--deep",
      requirement: "anchor apple generic and certificate leaf[field.1.2.840.113635.100.6.1.13] exists and certificate leaf[subject.OU] = ",
      subject: "certificate leaf[subject.CN] = "
    },
    installer: {
      command: "pkgutil",
      verify: ["--check-signature"],
      leaf: /^\s*1\.\s+/u
    },
    assessment: {
      command: "spctl",
      execute: ["--assess", "--type", "execute"],
      install: ["--assess", "--type", "install"]
    },
    staple: {
      command: "xcrun",
      verify: ["stapler", "validate"]
    },
    locale: { LC_ALL: "C", LANG: "C" }
  }
});
