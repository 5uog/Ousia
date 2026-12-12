/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const npmContractCases = {
  setup: {
    execFileSync: "npm",
    execFileSyncSecond: () => ["root", "-g"],
    joinSecond: "npm",
    joinThird: "tar",
    joinSecondOusiaNpmContract: "ousia-npm-contract-"
  },

  dockerToolchain: { declaration: /** @type {const} */ (".nvmrc"), verifyNodeThird: "0.0.0", verifyNodeSixth: "0.0.0" },

  dockerTarContract: {
    joinSecond: "replacement",
    exports: () => ({}),
    dependencies: () => ({}),
    expectedValue: () => ({ code: "ERR_ASSERTION" }),
    expectedValueCode: () => ({ code: "ENOENT" })
  },

  dockerNpmProbe: { joinSecond: "cache" }
};
