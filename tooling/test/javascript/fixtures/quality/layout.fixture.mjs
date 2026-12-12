/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { TEST_ROOT, JAVASCRIPT_FIXTURE_ROOT, JAVASCRIPT_HELPER_ROOT, JAVASCRIPT_MOCK_ROOT, NATIVE_FIXTURE_ROOT } from "../../../../repository/config/paths.mjs";
import { PYTHON_TEST_ROOT } from "../../../../quality/config/repository.mjs";

export const layoutCases = {
  repositoryLayout: {
    mixedConfigFormats: () => ["commands.mjs", "commands.json"],
    expectedDirectoryLayoutError: /** @type {const} */ ("tooling.architecture.mixed_config"),
    javascriptAndPowershell: () => ["build.mjs", "inventory.ps1"],
    expectedDirectoryLayoutErrorToolingRepositoryMixedLanguages: /** @type {const} */ ("tooling.repository.mixed_languages"),
    javascriptAndShell: () => ["build.mjs", "build.sh"],
    typescriptAndTsx: () => ["settings.ts", "settings.tsx"],
    expectedDirectoryLayoutErrorToolingArchitectureMixedTsx: /** @type {const} */ ("tooling.architecture.mixed_tsx"),
    singleTypescriptSource: () => ["source.ts"],
    singleJsonConfig: () => ["commands.json"],
    singlePowershellScript: () => ["inventory.ps1"],
    pairedPowershellScripts: () => ["query.ps1", "install.ps1"],
    environmentAndJavascript: () => ["config.env", "config.mjs"],
    noChildDirectories: 0,
    expectedDockerDirectoryLayoutError: /** @type {const} */ ("tooling.repository.mixed_extensions"),
    commonjsAndEsm: () => ["config.cjs", "config.mjs"],
    singletonPythonSource: () => ["source.py"],
    expectedDockerDirectoryLayoutErrorToolingRepositorySingleFileDirectory: /** @type {const} */ ("tooling.repository.single_file_directory"),
    permittedSingletonChildCount: 1,
    pairedPythonSources: () => ["archive.py", "verify.py"]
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

  /** @returns {[string, boolean][]} */
  dockerResourcePlacement: () => [
    ["tooling/test/docker/fixtures/data/compose.json", true],
    ["tooling/test/docker/data/compose.json", false],
    ["tooling/test/docker/fixtures/queries/release.jq", true],
    ["tooling/test/docker/queries/release.jq", false],
    ["tooling/test/docker/fixtures/context.Dockerfile", true],
    ["tooling/test/docker/context.Dockerfile", false],
    ["tooling/test/docker/fixtures/shell/build.fixture.sh", true],
    ["tooling/test/docker/shell/build.fixture.sh", false],
    ["tooling/test/docker/mocks/audit.mock.sh", true],
    ["tooling/test/docker/fixtures/audit.mock.sh", false],
    ["tooling/test/docker/mocks/audit.test.sh", false],
    ["tooling/test/docker/shell/audit.test.sh", true],
    ["tooling/docker/src/audit.mock.sh", true],
    ["tooling/docker/config/build.json", true]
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
