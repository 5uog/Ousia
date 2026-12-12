/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const compatibilityFixture = Object.freeze({
  nativeMathArguments: () => ["math"],
  temporaryScope: "compatibility",
  packagedArgument: "--packaged",
  developmentPackageRoot: "development",
  nonContainerArguments: () => [],
  runtimeArgumentCount: 5,
  writeMode: "write",
  readMode: "read"
});
