/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const updateSignatureCases = {
  distributionUpdatePublicKey: { missingSigningKey: "" },

  distributionUpdateSignatures: {
    emptyEnvironment: () => ({}),
    alternateWorkingDirectory: "other",
    windowsPlatform: /** @type {const} */ ("win32"),
    x64Architecture: /** @type {const} */ ("x64"),
    defaultVerificationAlgorithm: null,
    macPlatform: /** @type {const} */ ("darwin"),
    arm64Architecture: /** @type {const} */ ("arm64"),
    linuxPlatform: /** @type {const} */ ("linux"),
    expectedSignedArtifactCount: /** @type {const} */ (4)
  }
};
