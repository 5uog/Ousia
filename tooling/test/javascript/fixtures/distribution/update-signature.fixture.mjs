/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const updateSignatureCases = {
  distributionUpdatePublicKey: { updateSigner: "" },

  distributionUpdateSignatures: {
    signingKeyPath: () => ({}),
    joinSecond: "other",
    distribution: /** @type {const} */ ("win32"),
    distributionSecond: /** @type {const} */ ("x64"),
    verify: null,
    distributionDarwin: /** @type {const} */ ("darwin"),
    distributionSecondArm64: /** @type {const} */ ("arm64"),
    distributionLinux: /** @type {const} */ ("linux"),
    expectedLength: /** @type {const} */ (4)
  }
};
