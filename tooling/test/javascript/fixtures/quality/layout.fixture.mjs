/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const layoutCases = {
  repositoryLayout: {
    directoryLayoutError: () => ["commands.mjs", "commands.json"],
    expectedDirectoryLayoutError: /** @type {const} */ ("tooling.architecture.mixed_config"),
    directoryLayoutError2: () => ["build.mjs", "inventory.ps1"],
    expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages: /** @type {const} */ ("tooling.repository.mixed_languages"),
    directoryLayoutError3: () => ["build.mjs", "build.sh"],
    directoryLayoutError4: () => ["settings.ts", "settings.tsx"],
    expectedDirectoryLayoutErrorToolingArchitectureMixedTsx: /** @type {const} */ ("tooling.architecture.mixed_tsx"),
    directoryLayoutError5: () => ["source.ts"],
    directoryLayoutError6: () => ["commands.json"],
    directoryLayoutError7: () => ["inventory.ps1"],
    directoryLayoutError8: () => ["query.ps1", "install.ps1"],
    dockerDirectoryLayoutError: () => ["config.env", "config.mjs"],
    dockerDirectoryLayoutErrorSecond: 0,
    expectedDockerDirectoryLayoutError: /** @type {const} */ ("tooling.repository.mixed_extensions"),
    dockerDirectoryLayoutError2: () => ["config.cjs", "config.mjs"],
    dockerDirectoryLayoutError3: () => ["source.py"],
    expectedDockerDirectoryLayoutErrorToolingRepositorySingleFileDirectory: /** @type {const} */ ("tooling.repository.single_file_directory"),
    dockerDirectoryLayoutErrorSecondValue1: 1,
    dockerDirectoryLayoutError4: () => ["archive.py", "verify.py"]
  },

  repositoryLogPlacement: {
    policy: () => ({
      includeHidden: true,
      excludeRules: []
    })
  }
};
