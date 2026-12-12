/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const nativeAuthenticationCases = {
  setup: { oUSIANATIVERELEASE: "true", aPPLEID: "test@example.invalid", aPPLEAPPSPECIFICPASSWORD: "test-only" },

  distributionNativeSigningPolicy: {
    platformCases: () => ["win32", "darwin", "linux"],
    distributionSecond: /** @type {const} */ ("x64"),
    nativeSigningPolicySecond: () => ({}),
    nativeSigningConfigurationSecond: null,
    nativeSigningConfigurationThird: () => ({}),
    freeEnvironment: () => ({ OUSIA_NATIVE_RELEASE: "true", OUSIA_WINDOWS_SIGNING_MODE: "", OUSIA_MAC_SIGNING_MODE: "" }),
    cSCLINK: "",
    cSCINSTALLERLINK: " ",
    wINCSCLINK: "",
    cSCIDENTITYAUTODISCOVERY: "false",
    cSCKEYPASSWORD: "",
    expectedCSCLINK: /** @type {const} */ (""),
    expectedCSCINSTALLERLINK: /** @type {const} */ (" "),
    expectedWINCSCLINK: /** @type {const} */ (""),
    credentials: () => ({ CSC_LINK: "application-certificate", CSC_INSTALLER_LINK: "installer-certificate", WIN_CSC_LINK: "windows-certificate", CSC_KEY_PASSWORD: "test-only" }),
    platformCases2: () => ["win32", "darwin"],
    nativeSigningPolicySecondOUSIANATIVERELEASE: () => ({ OUSIA_NATIVE_RELEASE: "true" }),
    hasOwnSecond: "forceCodeSigning",
    expectedIdentity: /** @type {const} */ ("-"),
    nativeSigningPolicy: "win32",
    oUSIAWINDOWSSIGNINGMODE: "developer-id",
    nativeSigningPolicyDarwin: "darwin",
    oUSIAMACSIGNINGMODE: "authenticode",
    oUSIAWINDOWSSIGNINGMODEAuthenticode: "authenticode",
    oUSIAMACSIGNINGMODEDeveloperId: "developer-id",
    oUSIAWINDOWSSIGNINGMODENone: "none",
    oUSIAMACSIGNINGMODENone: "none",
    oUSIAWINDOWSSIGNERSHA1: "invalid",
    distribution: /** @type {const} */ ("linux"),
    distributionWin32: /** @type {const} */ ("win32"),
    type: "signtool",
    signingHashAlgorithms: () => ["sha256"],
    expectedSignExts: () => [".exe", ".dll", ".node"],
    wINCSCLINKTestCertificate: "test-certificate",
    hasOwnSecondCertificateSha1: "certificateSha1",
    aPPLEAPPSPECIFICPASSWORD: "",
    aPPLETEAMID: "ZZ12CD34EF",
    distributionDarwin: /** @type {const} */ ("darwin"),
    distributionSecondArm64: /** @type {const} */ ("arm64"),
    replace: () => /^Developer ID Application: /u,
    replaceSecond: "",
    replace2: () => /^Developer ID Installer: /u,
    nativeSigningPolicyLinux: "linux",
    requireNativeAuthentication: "linux",
    requireNativeAuthenticationSecond: null,
    requireNativeAuthenticationWin32: "win32",
    requireNativeAuthenticationDarwin: "darwin"
  },

  distributionAuthenticode: {
    distribution: /** @type {const} */ ("win32"),
    distributionSecond: /** @type {const} */ ("x64"),
    expectedCommand: /** @type {const} */ ("powershell.exe"),
    status: "Valid",
    type: "Authenticode",
    timestamp: true,
    testSecond: () => ({ status: "HashMismatch" }),
    testSecondType: () => ({ type: "Catalog" }),
    testSecondTimestamp: () => ({ timestamp: false }),
    statusNotSigned: "NotSigned"
  },

  distributionDeveloperId: { distribution: /** @type {const} */ ("darwin"), distributionSecond: /** @type {const} */ ("x64"), fail: "", at: -1, stdout: "", includes: "--deep", includesValidate: "validate", includesInstall: "install" }
};
