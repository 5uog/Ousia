/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const compatibilityCases = {
  setup: {
    nativeMathArguments: () => ["math"],
    temporaryScope: "compatibility",
    packagedArgument: "--packaged",
    developmentPackageRoot: "development",
    nonContainerArguments: () => [],
    runtimeModes: () => ["write", "read"]
  }
};
