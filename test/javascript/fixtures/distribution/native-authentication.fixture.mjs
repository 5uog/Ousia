/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const nativeAuthenticationCases = {
  setup: { nativeReleaseFlag: "true", appleAccount: "test@example.invalid", appleApplicationPassword: "test-only" },

  distributionNativeSigningPolicy: {
    platformCases: () => ["win32", "darwin", "linux"],
    x64Architecture: /** @type {const} */ ("x64"),
    developmentEnvironment: () => ({}),
    developmentPolicy: null,
    developmentConfigurationEnvironment: () => ({}),
    freeEnvironment: () => ({ OUSIA_NATIVE_RELEASE: "true", OUSIA_WINDOWS_SIGNING_MODE: "", OUSIA_MAC_SIGNING_MODE: "" }),
    emptyCertificateLink: "",
    blankInstallerCertificateLink: " ",
    emptyWindowsCertificateLink: "",
    disabledIdentityDiscovery: "false",
    emptyCertificatePassword: "",
    expectedEmptyCertificateLink: /** @type {const} */ (""),
    expectedBlankInstallerCertificateLink: /** @type {const} */ (" "),
    expectedEmptyWindowsCertificateLink: /** @type {const} */ (""),
    credentials: () => ({ CSC_LINK: "application-certificate", CSC_INSTALLER_LINK: "installer-certificate", WIN_CSC_LINK: "windows-certificate", CSC_KEY_PASSWORD: "test-only" }),
    desktopSigningPlatforms: () => ["win32", "darwin"],
    nativeReleaseEnvironment: () => ({ OUSIA_NATIVE_RELEASE: "true" }),
    forceCodeSigningKey: "forceCodeSigning",
    adHocIdentity: /** @type {const} */ ("-"),
    windowsPolicyPlatform: "win32",
    unsupportedWindowsMode: "developer-id",
    macPolicyPlatform: "darwin",
    unsupportedMacMode: "authenticode",
    authenticodeMode: "authenticode",
    developerIdMode: "developer-id",
    unsignedWindowsMode: "none",
    unsignedMacMode: "none",
    invalidThumbprint: "invalid",
    linuxPlatform: /** @type {const} */ ("linux"),
    windowsPlatform: /** @type {const} */ ("win32"),
    windowsSigningTool: "signtool",
    signingHashAlgorithms: () => ["sha256"],
    expectedSignExts: () => [".exe", ".dll", ".node"],
    windowsCertificateLink: "test-certificate",
    certificateThumbprintKey: "certificateSha1",
    missingApplePassword: "",
    wrongAppleTeam: "ZZ12CD34EF",
    macPlatform: /** @type {const} */ ("darwin"),
    arm64Architecture: /** @type {const} */ ("arm64"),
    applicationIdentityPrefixPattern: () => /^Developer ID Application: /u,
    emptyIdentityPrefix: "",
    installerIdentityPrefixPattern: () => /^Developer ID Installer: /u,
    linuxPolicyPlatform: "linux",
    linuxVerificationPlatform: "linux",
    missingAuthentication: null,
    windowsVerificationPlatform: "win32",
    macVerificationPlatform: "darwin"
  },

  distributionAuthenticode: {
    windowsPlatform: /** @type {const} */ ("win32"),
    x64Architecture: /** @type {const} */ ("x64"),
    powershellCommand: /** @type {const} */ ("powershell.exe"),
    validSignatureStatus: "Valid",
    authenticodeSignatureType: "Authenticode",
    timestampPresent: true,
    hashMismatchResponse: () => ({ status: "HashMismatch" }),
    catalogSignatureResponse: () => ({ type: "Catalog" }),
    missingTimestampResponse: () => ({ timestamp: false }),
    unsignedStatus: "NotSigned"
  },

  distributionDeveloperId: { macPlatform: /** @type {const} */ ("darwin"), x64Architecture: /** @type {const} */ ("x64"), initialFailureSelector: "", lastArgumentIndex: -1, emptyCommandOutput: "", deepVerificationArgument: "--deep", notarizationValidationArgument: "validate", installerAssessmentArgument: "install" }
};
