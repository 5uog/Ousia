/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { MANIFEST_PATH, LOCK_PATH, TYPESCRIPT_PROJECTS, TEST_ROOT, DOCKER_TEST_ROOT, NATIVE_SOURCE_ROOTS } from "../../../shared/project/config/paths.mjs";
import { TOOLING_LOG_ROOT } from "../../../shared/project/config/logging.mjs";
import { RELOCATED_STORAGE_DIRECTORY } from "../../../shared/project/config/exclusions.mjs";
import { RUST_FORMAT } from "../../repository/config/format/rust.mjs";
import { PYTHON_SOURCE_PATTERN } from "../../repository/config/format/python.mjs";

export const SOURCE_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/u;
export const SPDX_HEADER_SPACING = /^(?:\/\*\n \* SPDX-FileCopyrightText:[^\n]+\n \* SPDX-License-Identifier:[^\n]+\n \*\/|(?:\/\/|#) SPDX-FileCopyrightText:[^\n]+\n(?:\/\/|#) SPDX-License-Identifier:[^\n]+)\n\n(?=[^\n])/u;
export const SOURCE_PATTERN = /\.(?:[cm]?js|[cm]?ts|tsx)$/u;
export const TEST_RESOURCE_DIRECTORIES = Object.freeze(["config", "fixtures", "constants", "data", "mocks", "helpers", "schemas", "templates"]);
export const TEST_SOURCE_PATTERN = /\.test\.(?:[cm]?js|[cm]?ts|tsx|rs|py)$/u;
export const TEST_FIXTURE_PATTERN = /\.fixture\.[cm]?js$/u;
export const TEST_MOCK_PATTERN = /\.mock\.[cm]?js$/u;
export const NATIVE_TEST_FIXTURE_PATTERN = /\.fixture\.rs$/u;
export const DOCKER_LAYOUT_ROOTS = Object.freeze(["tooling/automation/docker", DOCKER_TEST_ROOT]);
export const DOCKER_TEST_FIXTURE_PATTERN = /(?:\.fixture\.(?:sh|[cm]?js)|\.(?:json|jq|Dockerfile))$/u;
export const DOCKER_TEST_MOCK_PATTERN = /\.mock\.(?:sh|[cm]?js)$/u;
export const PYTHON_TEST_ROOT = `${DOCKER_TEST_ROOT}/oci`;
export const PYTHON_TEST_FIXTURE_ROOT = `${PYTHON_TEST_ROOT}/fixtures`;
export const PYTHON_TEST_HELPER_ROOT = `${PYTHON_TEST_ROOT}/helpers`;
export const LEGACY_PYTHON_FIXTURE_PATTERN = /(?:^|\/)fixtures\.py$/u;
export const PYTHON_TEST_MODULE_PATTERN = /(?:^|\/)[a-z][a-z0-9_]*\.py$/u;
export const DIRECTORY_DATA_PATTERN = /\.jsonc?$/u;
export const DIRECTORY_SOURCE_LANGUAGES = Object.freeze([/\.[cm]?js$/u, /\.(?:[cm]?ts|tsx)$/u, /\.rs$/u, /\.ps1$/u, /\.(?:sh|bash)$/u, /\.(?:cmd|bat)$/u, PYTHON_SOURCE_PATTERN, /\.css$/u]);
export const SOURCE_LOCATIONS = Object.freeze([
  {
    pattern: /\.[cm]?js$/u,
    roots: ["tooling", TEST_ROOT],
    files: ["eslint.config.mjs"],
    exclusive: false
  },
  {
    pattern: /\.(?:[cm]?ts|tsx)$/u,
    roots: [BUILD_PATHS.source, TEST_ROOT],
    files: [],
    exclusive: false
  },
  {
    pattern: RUST_FORMAT.sourcePattern,
    roots: NATIVE_SOURCE_ROOTS,
    files: [],
    exclusive: true
  },
  {
    pattern: /\.jsx$/u,
    roots: [],
    files: [],
    exclusive: false
  },
  {
    pattern: PYTHON_SOURCE_PATTERN,
    roots: ["tooling/automation/docker/oci", PYTHON_TEST_ROOT],
    files: [],
    exclusive: false
  }
]);
export const REQUIRED_FILES = Object.freeze([
  MANIFEST_PATH,
  LOCK_PATH,
  ".editorconfig",
  ".gitattributes",
  ".gitignore",
  ".npmrc",
  ".nvmrc",
  "Dockerfile",
  ".dockerignore",
  "docker-compose.yml",
  "tooling/automation/docker/config/compose/development.yml",
  "tooling/automation/docker/config/compose/build.yml",
  ".devcontainer/devcontainer.json",

  ".prettierrc",
  ".prettierignore",
  "eslint.config.mjs",
  ".stylelintrc.json",
  ".htmlvalidate.json",
  ".markdownlint.jsonc",
  ".markdownlint-cli2.jsonc",
  "cspell.json",

  ".vscode/extensions.json",
  ".vscode/settings.json",
  ".vscode/tasks.json",
  ".vscode/launch.json",
  ".github/dependabot.yml",
  ".github/rulesets/main-protection.json",
  ".github/rulesets/main-contribution.json",
  ".github/rulesets/release-tags.json",
  ".github/workflows/ci.yml",
  ".github/workflows/docker.yml",
  ".github/workflows/docker-target.yml",
  ".github/workflows/publish-docker.yml",
  ".github/workflows/release.yml",
  ".github/workflows/security.yml",
  ".github/workflows/codeql.yml",
  ".github/workflows/dependency-review.yml",
  ".github/workflows/scam-guard.yml",

  "tsconfig.json",
  ...TYPESCRIPT_PROJECTS,
  BUILD_PATHS.desktopFiles,
  BUILD_PATHS.native,
  BUILD_PATHS.nativeLock,
  "rust-toolchain.toml",
  RUST_FORMAT.configPath,

  "README.md",
  "SECURITY.md",
  "TRADEMARK.md",
  "SUPPORT.md",
  "PRIVACY.md",
  "GOVERNANCE.md",
  "CONTRIBUTING.md",
  "CODE_OF_CONDUCT.md",

  "docs/development/docker.md",
  "docs/security/threat-model.md",
  "docs/security/update-authentication.md",
  "docs/security/key-management.md",
  "docs/security/repository-protection.md",

  ".github/PULL_REQUEST_TEMPLATE.md",
  ".github/ISSUE_TEMPLATE/bug-report.yml",
  ".github/ISSUE_TEMPLATE/calculation-discrepancy.yml",
  ".github/ISSUE_TEMPLATE/config.yml",
  ".github/ISSUE_TEMPLATE/feature-request.yml",
  ".github/ISSUE_TEMPLATE/install-problem.yml",
  ".github/ISSUE_TEMPLATE/localization-issue.yml",
  ".github/ISSUE_TEMPLATE/update-problem.yml",
  ".github/CODEOWNERS",
  ".github/VULNERABILITY_REPORT.yml"
]);

export const STORAGE_REQUIRED_FILES = Object.freeze([
  "src/storage/database/schemas/migrations.json",
  "src/storage/database/queries/statements.json",
  "src/storage/entry.ts",

  "src/storage/database/connection.ts",
  "src/storage/database/transaction.ts",

  "src/storage/files/filesystem.ts",
  "src/storage/files/records.ts",
  "src/storage/files/catalog.ts",

  "src/storage/settings/values.ts",
  "src/storage/settings/icons.ts",
  "src/storage/files/relocation.ts"
]);

export const FORBIDDEN_TRACKED = new RegExp(String.raw`^${TOOLING_LOG_ROOT}(?:\/|$)|(?:^|\/)(?:node_modules|dist|build-artifacts|runtime-data|target|${RELOCATED_STORAGE_DIRECTORY.source.slice(1)}[^/]*|local-data|market-data|backups|\.env(?:\..*)?)(?:\/|$)|(?:^|\/).*\.(?:key|pem|pfx|sqlite3?|db|parquet|duckdb)(?:-wal|-shm|\.wal)?$`, "u");
