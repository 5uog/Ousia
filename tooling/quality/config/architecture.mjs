/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const TOOLING_OWNERS = Object.freeze({
  docker: ["docker", "build", "repository", "messages"],
  build: ["build", "repository", "messages", "terminal"],
  exporter: ["exporter", "repository", "messages"],
  "png-to-svg": ["png-to-svg", "repository", "messages"],
  quality: ["quality", "repository", "build", "messages", "terminal"],
  repository: ["repository", "messages", "terminal"],
  moderation: ["moderation", "repository", "messages"],
  messages: ["messages"],
  terminal: ["terminal", "messages"]
});

export const SCRIPT_CONFIG_DEPENDENCIES = Object.freeze({
  repository: ["build", "exporter"],
  quality: ["docker"]
});

export const TOOLING_PRODUCT_CONTRACTS = Object.freeze({ "tooling/repository/changelog.mjs": "src/config/settings/updates/version.ts", "tooling/build/scripts/verify.mjs": "src/config/settings/updates/version.ts", "tooling/build/distribution/release-publication.mjs": "src/config/settings/updates/version.ts", "tooling/build/distribution/release-notes.mjs": "src/config/settings/updates/version.ts" });

export const RUST_OWNERS = Object.freeze({
  "ousia-compatibility": ["ousia-market"],
  "ousia-domain": [],
  "ousia-market": ["ousia-domain"],
  "ousia-worker": ["ousia-domain", "ousia-market"]
});

export const APPLICATION_OWNERS = Object.freeze({
  app: ["app", "config", "constants", "helpers", "event-stream", "storage", "runtime", "jobs"],
  runtime: ["runtime", "config", "constants"],
  jobs: ["jobs", "config", "constants", "runtime", "storage"],
  storage: ["storage", "config", "constants", "helpers"],
  preload: ["preload", "config", "constants"],
  ui: ["ui", "config", "constants", "helpers"],
  config: ["config", "constants", "helpers"],
  helpers: ["helpers", "constants", "config"],
  constants: ["constants"],
  "event-stream": ["event-stream", "config", "constants"]
});

export const APPLICATION_EXTERNALS = Object.freeze({
  app: ["electron"],
  runtime: ["node:child_process", "node:crypto", "node:fs"],
  jobs: ["node:crypto"],
  storage: ["node:sqlite"],
  preload: ["electron"],
  ui: ["react", "react-dom", "micromark"],
  config: [],
  helpers: [],
  constants: [],
  "event-stream": []
});

export const CANONICAL_DEFINITIONS = Object.freeze({ TOOLING_LOG_ROOT: "tooling/repository/config/logging.mjs", COMMAND_LOG: "tooling/repository/config/logging.mjs", QUALITY_REPORT: "tooling/quality/config/report.mjs", TERMINAL_OUTPUT: "tooling/terminal/config/presentation.mjs", TERMINAL_SESSION: "tooling/terminal/config/presentation.mjs", TEST_ROOT: "tooling/repository/config/paths.mjs", CURRENT_STAGE: "tooling/repository/config/stage.mjs", SOURCE_ROOTS: "tooling/repository/config/paths.mjs", RUST_OWNERS: "tooling/quality/config/architecture.mjs", APPLICATION_OWNERS: "tooling/quality/config/architecture.mjs", PROJECT_ROOT: "tooling/repository/config/paths.mjs", PRODUCT_NAME: "tooling/repository/config/manifest.mjs", PRODUCT_VERSION_PATTERN: "tooling/repository/config/manifest.mjs", COMMANDS: "tooling/repository/config/commands.mjs", DISPATCHER: "tooling/repository/config/commands.mjs", MANIFEST_PATH: "tooling/repository/config/paths.mjs", LOCK_PATH: "tooling/repository/config/paths.mjs", ASSET_PATHS: "tooling/repository/config/paths.mjs", SVG_ASSET_PATH: "tooling/repository/config/paths.mjs", TYPESCRIPT_PROJECTS: "tooling/repository/config/paths.mjs", BUILD_PATHS: "tooling/build/config/paths.mjs", BUILD_PROCESS_POLICY: "tooling/build/config/process.mjs", RELEASE_WORKFLOW: "tooling/build/config/release.mjs", RELEASE_PUBLICATION: "tooling/build/config/release.mjs", LINUX_ELECTRON_SANDBOX: "tooling/build/config/process.mjs", COMMANDS_PATH: "tooling/repository/config/commands.mjs", JAVASCRIPT_FIXTURE_ROOT: "tooling/repository/config/paths.mjs", WORKER_LAYOUT: "tooling/build/config/paths.mjs", BUILD_CONFIG: "tooling/build/config/packaging.mjs", GATES: "tooling/quality/config/gates.mjs", DEFAULT_EXCLUDED_DIRECTORY_NAMES: "tooling/repository/config/exclusions.mjs", DEFAULT_EXCLUDED_RELATIVE_PREFIXES: "tooling/repository/config/exclusions.mjs" });

export const UI_OWNERS = Object.freeze({
  client: ["client"],
  components: ["components", "client"],
  pages: ["pages", "components", "client"],
  shell: ["shell", "pages", "components", "client"]
});
export const PUBLIC_ENTRY = /^src\/(?:event-stream\/stream|storage\/entry|runtime\/entry|jobs\/entry|helpers\/(?:decimal-conversion|gif)|constants\/(?:identity|chromium|units|png|gif|ico|ipc|worker|jobs|decimal|windows-shell|desktop-platform|background-image|splash-image|shortcut-keys))\.ts$/u;
export const SQL_LITERAL_PATTERN = /^\s*(?:SELECT\s+(?:.+\bFROM\b|\d+\b|['"*?])|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX|VIEW|TRIGGER)\b|PRAGMA\s+\w+|COPY\s*\(|BEGIN(?:\s+(?:IMMEDIATE|TRANSACTION|DEFERRED|EXCLUSIVE)\b|\s*;)|(?:COMMIT|ROLLBACK)\s*;?\s*$)/isu;
export const SQL_TRANSACTION_COMMAND_PATTERN = /^\s*(?:BEGIN|COMMIT|ROLLBACK)\s*$/iu;
export const SQL_EXECUTION_METHODS = Object.freeze(["exec", "prepare", "run", "runAndReadAll"]);
