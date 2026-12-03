/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const SOURCE_PATTERN = /\.(?:[cm]?js|[cm]?ts|tsx)$/u;
export const SOURCE_LOCATIONS = Object.freeze([
  {
    pattern: /\.[cm]?js$/u,
    roots: ["tooling", "tests"],
    files: ["eslint.config.mjs"],
    exclusive: false
  },
  {
    pattern: /\.(?:[cm]?ts|tsx)$/u,
    roots: ["src"],
    files: ["vite.config.ts"],
    exclusive: false
  },
  {
    pattern: /\.rs$/u,
    roots: ["engine"],
    files: [],
    exclusive: true
  }
]);
export const REQUIRED_FILES = Object.freeze(["package.json", "package-lock.json", ".editorconfig", ".gitattributes", ".gitignore", ".npmrc", ".nvmrc", ".prettierrc", ".prettierignore", "eslint.config.mjs", ".stylelintrc.json", ".htmlvalidate.json", ".markdownlint.jsonc", ".markdownlint-cli2.jsonc", "cspell.json", ".vscode/extensions.json", ".vscode/settings.json", ".vscode/tasks.json", ".vscode/launch.json", ".github/dependabot.yml", ".github/workflows/ci.yml", "tsconfig.tooling.json", "rust-toolchain.toml", "rustfmt.toml"]);
export const FORBIDDEN_TRACKED = /(?:^|\/)(?:node_modules|dist|build-artifacts|runtime-data|quality-gate-logs|target|local-data|market-data|backups|\.env(?:\..*)?)(?:\/|$)|(?:^|\/).*\.(?:key|pem|pfx|sqlite3?|db|parquet|duckdb)(?:-wal|-shm|\.wal)?$/u;

export const DIAGNOSTIC_POLICY = Object.freeze({
  exceptions: ["Error", "TypeError", "RangeError", "SyntaxError", "ReferenceError", "AggregateError"],
  consoleMethods: ["log", "error", "warn", "info", "debug"],
  assertMessageIndex: { ok: 1, equal: 2, strictEqual: 2, notEqual: 2, notStrictEqual: 2, deepEqual: 2, deepStrictEqual: 2, notDeepEqual: 2, notDeepStrictEqual: 2, match: 2, doesNotMatch: 2, throws: 2, rejects: 2, doesNotThrow: 2, doesNotReject: 2, fail: 0 },
  catalogueCalls: {
    errorText: { kind: "errors", index: 0 },
    logText: { kind: "logs", index: 0 },
    verified: { kind: "logs", index: 0 },
    assertPng: { kind: "errors", index: 1 },
    exportIssue: { kind: "errors", index: 0 }
  }
});
