/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const npmContractCases = {
  setup: {
    npmExecutable: "npm",
    globalNpmRootArguments: () => ["root", "-g"],
    npmDirectory: "npm",
    tarPackageDirectory: "tar",
    temporaryPrefix: "ousia-npm-contract-"
  },

  dockerToolchain: { declaration: /** @type {const} */ (".nvmrc"), incompatibleTarVersion: "0.0.0", incompatibleNpmVersion: "0.0.0" },

  dockerTarContract: {
    replacementDirectory: "replacement",
    missingExports: () => ({}),
    missingDependencies: () => ({}),
    missingSemverFailure: () => ({ code: "ERR_ASSERTION" }),
    missingPackageFailure: () => ({ code: "ENOENT" })
  },

  dockerNpmProbe: { cacheDirectory: "cache" }
};
