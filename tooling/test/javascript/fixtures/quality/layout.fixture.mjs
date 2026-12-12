/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TEST_ROOT, JAVASCRIPT_FIXTURE_ROOT, JAVASCRIPT_HELPER_ROOT, JAVASCRIPT_MOCK_ROOT, NATIVE_FIXTURE_ROOT } from "../../../../repository/config/paths.mjs";
import { PYTHON_TEST_ROOT } from "../../../../quality/config/repository.mjs";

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

  /** @returns {[string, boolean][]} */
  fixturePlacement: () => [
    [`${TEST_ROOT}/javascript/settings.fixture.mjs`, false],
    [`${JAVASCRIPT_FIXTURE_ROOT}/settings.test.mjs`, false],
    [`${JAVASCRIPT_FIXTURE_ROOT}/settings.fixture.mjs`, true],
    [`${JAVASCRIPT_HELPER_ROOT}/fingerprint.mjs`, true],
    [`${JAVASCRIPT_HELPER_ROOT}/misplaced.test.mjs`, false],
    [`${JAVASCRIPT_HELPER_ROOT}/misplaced.fixture.mjs`, false],
    [`${JAVASCRIPT_MOCK_ROOT}/shortcut-dom.mock.mjs`, true],
    [`${JAVASCRIPT_MOCK_ROOT}/misplaced.fixture.mjs`, false],
    [`${JAVASCRIPT_MOCK_ROOT}/misplaced.test.mjs`, false],
    [`${JAVASCRIPT_HELPER_ROOT}/misplaced.mock.mjs`, false],
    [`${JAVASCRIPT_FIXTURE_ROOT}/misplaced.mock.mjs`, false],
    ["src/app/misplaced.mock.mjs", false],
    [`${TEST_ROOT}/javascript/fingerprint.mjs`, false],
    [`${JAVASCRIPT_FIXTURE_ROOT}/quality/command.fixture.mjs`, true],
    [`${TEST_ROOT}/javascript/quality/layout.test.mjs`, true],
    [`${TEST_ROOT}/native/compatibility.test.rs`, true],
    [`${NATIVE_FIXTURE_ROOT}/domain.fixture.rs`, true],
    [`${NATIVE_FIXTURE_ROOT}/parquet.fixture.rs`, true],
    [`${NATIVE_FIXTURE_ROOT}/misplaced.test.rs`, false],
    [`${TEST_ROOT}/native/misplaced.fixture.rs`, false],
    [`${JAVASCRIPT_FIXTURE_ROOT}/misplaced.fixture.rs`, false],
    [`${PYTHON_TEST_ROOT}/fixtures.py`, true],
    [`${PYTHON_TEST_ROOT}/image.test.py`, true],
    [`${PYTHON_TEST_ROOT}/unclassified.py`, false],
    ["tooling/docker/src/oci/fixtures.py", false],
    ["tooling/build/src/settings.fixture.mjs", false],
    ["tooling/build/src/settings.mjs", true],
    ["engine/crates/domain/src/domain.fixture.rs", false]
  ],

  sqlPlacement: {
    statements: () => ["build/sql/foreign-keys.sql", "build/sql/create-probe.sql", "build/sql/invalid-child.sql", "build/sql/rollback-parent.sql", "build/sql/parent-count.sql", "build/sql/read-parquet.sql", "build/sql/copy-parquet.sql", "settings/sql/read-only.sql"],
    ordinaryLiterals: () => ["settings.sqlite3", "copy", "selection", "transaction", "log.started"],
    transactionCommands: () => ["begin", "commit", "rollback"],
    sourceName: "fixture.cjs"
  },

  repositoryLogPlacement: {
    policy: () => ({
      includeHidden: true,
      excludeRules: []
    })
  }
};
