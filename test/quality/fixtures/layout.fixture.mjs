/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PYTHON_TEST_ROOT, PYTHON_TEST_FIXTURE_ROOT, PYTHON_TEST_HELPER_ROOT } from "../../../tooling/automation/quality/config/repository.mjs";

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
  testAreaPlacement: () => [
    ["test/build/fixtures/build-info.fixture.mjs", true],
    ["test/build/fixtures/build/build-info.fixture.mjs", false],
    ["test/distribution/helpers/distribution/fingerprint.mjs", false],
    ["test/docker/fixtures/data/compose.json", true],
    ["test/settings/fixtures/window/geometry.fixture.mjs", true],
    ["test/quality/fixtures/json/malformed.json.invalid", true],
    ["test/native/fixtures/domain.fixture.rs", true],
    ["test/javascript/fixtures/input.json", false],
    ["test/fixtures/input.json", false],
    ["test/input.json", false],
    ["src/config/app/data/identity.json", true]
  ],

  /** @returns {[string, boolean][]} */
  toolingPlacement: () => [
    ["tooling/exporter/scripts/run.mjs", true],
    ["tooling/png-to-svg/templates/icon.svg.template", true],
    ["tooling/automation/build/scripts/package.mjs", true],
    ["tooling/automation/repository/config/data/commands.json", true],
    ["tooling/shared/project/filesystem/paths.mjs", true],
    ["tooling/shared/messages/data/errors/en.json", true],
    ["tooling/shared/terminal/render.mjs", true],
    ["tooling/build/scripts/package.mjs", false],
    ["tooling/quality/config/repository.mjs", false],
    ["tooling/shared/repository/filesystem/paths.mjs", false],
    ["tooling/config/options.json", false],
    ["tooling/shared/unknown/config.json", false],
    ["tooling/automation/config/commands.json", false],
    ["tooling/automation/other/scripts/run.mjs", false],
    ["test/build/fixtures/build-info.fixture.mjs", true]
  ],

  /** @returns {[string, boolean][]} */
  fixturePlacement: () => [
    ["test/javascript/settings.fixture.mjs", false],
    ["test/settings/fixtures/settings.test.mjs", false],
    ["test/settings/fixtures/settings.fixture.mjs", true],
    ["test/distribution/helpers/fingerprint.mjs", true],
    ["test/distribution/helpers/misplaced.test.mjs", false],
    ["test/distribution/helpers/misplaced.fixture.mjs", false],
    ["test/settings/mocks/shortcut-dom.mock.mjs", true],
    ["test/settings/mocks/misplaced.fixture.mjs", false],
    ["test/settings/mocks/misplaced.test.mjs", false],
    ["test/distribution/helpers/misplaced.mock.mjs", false],
    ["test/settings/fixtures/misplaced.mock.mjs", false],
    ["src/app/misplaced.mock.mjs", false],
    ["test/javascript/fingerprint.mjs", false],
    ["test/quality/fixtures/command.fixture.mjs", true],
    ["test/quality/layout.test.mjs", true],
    ["test/javascript/quality/layout.test.mjs", false],
    ["test/docker/fixtures/toolchain/bootstrap.fixture.mjs", true],
    ["test/electron/config/compilation.mjs", true],
    ["test/fixtures/settings.fixture.mjs", false],
    ["test/native/compatibility.test.rs", true],
    ["test/native/fixtures/domain.fixture.rs", true],
    ["test/native/fixtures/parquet.fixture.rs", true],
    ["test/native/fixtures/misplaced.test.rs", false],
    ["test/native/misplaced.fixture.rs", false],
    ["test/settings/fixtures/misplaced.fixture.rs", false],
    [`${PYTHON_TEST_ROOT}/fixtures.py`, false],
    [`${PYTHON_TEST_FIXTURE_ROOT}/workspace.py`, true],
    [`${PYTHON_TEST_HELPER_ROOT}/archive.py`, true],
    [`${PYTHON_TEST_FIXTURE_ROOT}/misplaced.test.py`, false],
    [`${PYTHON_TEST_HELPER_ROOT}/misplaced.test.py`, false],
    [`${PYTHON_TEST_ROOT}/image.test.py`, true],
    [`${PYTHON_TEST_ROOT}/unclassified.py`, false],
    ["tooling/automation/docker/oci/fixtures.py", false],
    ["tooling/automation/build/settings.fixture.mjs", false],
    ["tooling/automation/build/settings.mjs", true],
    ["engine/crates/domain/src/domain.fixture.rs", false]
  ],

  /** @returns {[string, boolean][]} */
  dockerResourcePlacement: () => [
    ["test/docker/fixtures/data/compose.json", true],
    ["test/docker/data/compose.json", false],
    ["test/docker/fixtures/queries/release.jq", true],
    ["test/docker/queries/release.jq", false],
    ["test/docker/fixtures/context.Dockerfile", true],
    ["test/docker/context.Dockerfile", false],
    ["test/docker/fixtures/shell/build.fixture.sh", true],
    ["test/docker/shell/build.fixture.sh", false],
    ["test/docker/mocks/audit.mock.sh", true],
    ["test/docker/fixtures/audit.mock.sh", false],
    ["test/docker/mocks/audit.test.sh", false],
    ["test/docker/shell/audit.test.sh", true],
    ["tooling/automation/docker/audit.mock.sh", true],
    ["tooling/automation/docker/config/build.json", true]
  ],

  sqlPlacement: {
    statements: () => ["test/electron/fixtures/sql/foreign-keys.sql", "test/electron/fixtures/sql/create-probe.sql", "test/electron/fixtures/sql/invalid-child.sql", "test/electron/fixtures/sql/rollback-parent.sql", "test/electron/fixtures/sql/parent-count.sql", "test/electron/fixtures/sql/read-parquet.sql", "test/electron/fixtures/sql/copy-parquet.sql", "test/settings/fixtures/sql/read-only.sql"],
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
