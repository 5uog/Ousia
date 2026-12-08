/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "../../build/config/paths.mjs";
import { MANIFEST_PATH, LOCK_PATH, TYPESCRIPT_PROJECTS, TEST_ROOT } from "../../repository/config/paths.mjs";

import { TOOLING_LOG_ROOT } from "../../repository/config/logging.mjs";
import { RELOCATED_STORAGE_DIRECTORY } from "../../repository/config/exclusions.mjs";

export const SOURCE_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\.[a-z0-9]+(?:-[a-z0-9]+)*)*$/u;
export const SPDX_HEADER_SPACING = /^(?:\/\*\n \* SPDX-FileCopyrightText:[^\n]+\n \* SPDX-License-Identifier:[^\n]+\n \*\/|(?:\/\/|#) SPDX-FileCopyrightText:[^\n]+\n(?:\/\/|#) SPDX-License-Identifier:[^\n]+)\n\n(?=[^\n])/u;
export const SOURCE_PATTERN = /\.(?:[cm]?js|[cm]?ts|tsx)$/u;
export const TEST_SOURCE_PATTERN = /\.test\.(?:[cm]?js|[cm]?ts|tsx|rs)$/u;
export const TEST_FIXTURE_PATTERN = /\.fixture\.[cm]?js$/u;
export const DIRECTORY_DATA_PATTERN = /\.jsonc?$/u;
export const DIRECTORY_SOURCE_LANGUAGES = Object.freeze([/\.[cm]?js$/u, /\.(?:[cm]?ts|tsx)$/u, /\.rs$/u, /\.ps1$/u, /\.(?:sh|bash)$/u, /\.(?:cmd|bat)$/u, /\.pyi?$/u, /\.css$/u]);
export const SOURCE_LOCATIONS = Object.freeze([
  {
    pattern: /\.[cm]?js$/u,
    roots: ["tooling"],
    files: ["eslint.config.mjs"],
    exclusive: false
  },
  {
    pattern: /\.(?:[cm]?ts|tsx)$/u,
    roots: [BUILD_PATHS.source, TEST_ROOT],
    files: ["vite.config.ts"],
    exclusive: false
  },
  {
    pattern: /\.rs$/u,
    roots: ["engine", `${TEST_ROOT}/native`],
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
    pattern: /\.pyi?$/u,
    roots: [],
    files: [],
    exclusive: false
  }
]);
export const REQUIRED_FILES = Object.freeze([MANIFEST_PATH, LOCK_PATH, ".editorconfig", ".gitattributes", ".gitignore", ".npmrc", ".nvmrc", ".prettierrc", ".prettierignore", "eslint.config.mjs", ".stylelintrc.json", ".htmlvalidate.json", ".markdownlint.jsonc", ".markdownlint-cli2.jsonc", "cspell.json", ".vscode/extensions.json", ".vscode/settings.json", ".vscode/tasks.json", ".vscode/launch.json", ".github/dependabot.yml", ".github/workflows/ci.yml", "tsconfig.json", ...TYPESCRIPT_PROJECTS, "vite.config.ts", BUILD_PATHS.desktopFiles, BUILD_PATHS.native, BUILD_PATHS.nativeLock, "rust-toolchain.toml", "rustfmt.toml", "README.md", "SECURITY.md", ".github/VULNERABILITY_REPORT.yml"]);
export const STORAGE_REQUIRED_FILES = Object.freeze(["src/config/storage/data/migrations.json", "src/config/storage/data/queries.json", "src/storage/entry.ts", "src/storage/database/connection.ts", "src/storage/database/transaction.ts", "src/storage/files/filesystem.ts", "src/storage/files/records.ts", "src/storage/files/catalog.ts", "src/storage/settings/values.ts", "src/storage/settings/icons.ts", "src/storage/files/relocation.ts"]);
export const FORBIDDEN_TRACKED = new RegExp(String.raw`^${TOOLING_LOG_ROOT}(?:\/|$)|(?:^|\/)(?:node_modules|dist|build-artifacts|runtime-data|target|${RELOCATED_STORAGE_DIRECTORY.source.slice(1)}[^/]*|local-data|market-data|backups|\.env(?:\..*)?)(?:\/|$)|(?:^|\/).*\.(?:key|pem|pfx|sqlite3?|db|parquet|duckdb)(?:-wal|-shm|\.wal)?$`, "u");

export const DIAGNOSTIC_POLICY = Object.freeze({
  exceptions: ["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "AggregateError"],
  consoleMethods: ["log", "error", "warn", "info", "debug", "trace"],
  presentationAttributes: ["title", "aria-label", "aria-description", "aria-valuetext", "alt", "placeholder", "label"],
  productIdentifier: /^(?:diagnostic|error|log|ui)\.[a-z0-9_]+(?:\.[a-z0-9_]+)*$/u,
  assertMessageIndex: { ok: 1, equal: 2, strictEqual: 2, notEqual: 2, notStrictEqual: 2, deepEqual: 2, deepStrictEqual: 2, notDeepEqual: 2, notDeepStrictEqual: 2, match: 2, doesNotMatch: 2, throws: 2, rejects: 2, doesNotThrow: 2, doesNotReject: 2, fail: 0 },
  catalogueCalls: {
    errorText: { kind: "errors", index: 0 },
    logText: { kind: "logs", index: 0 },
    verified: { kind: "logs", index: 0 },
    assertPng: { kind: "errors", index: 1 },
    exportIssue: { kind: "errors", index: 0 }
  }
});

export const UI_OWNERS = Object.freeze({
  client: ["client"],
  components: ["components", "client"],
  pages: ["pages", "components", "client"],
  shell: ["shell", "pages", "components", "client"]
});
export const PUBLIC_ENTRY = /^src\/(?:event-stream\/stream|storage\/entry|runtime\/entry|jobs\/entry)\.ts$/u;
export const SQL_LITERAL_PATTERN = /^\s*(?:SELECT\s+(?:.+\bFROM\b|\d+\b|['"*?])|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX|VIEW|TRIGGER)\b|PRAGMA\s+\w+|BEGIN\s+(?:IMMEDIATE|TRANSACTION)\b|(?:COMMIT|ROLLBACK)\s*;?\s*$)/isu;
