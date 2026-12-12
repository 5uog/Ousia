/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const TOOLING_OWNER_ROOTS = Object.freeze({
  docker: "tooling/automation/docker",
  build: "tooling/automation/build",
  exporter: "tooling/exporter",
  "png-to-svg": "tooling/png-to-svg",
  quality: "tooling/automation/quality",
  repository: "tooling/automation/repository",
  project: "tooling/shared/project",
  moderation: "tooling/automation/moderation",
  messages: "tooling/shared/messages",
  terminal: "tooling/shared/terminal"
});

export const TOOLING_OWNERS = Object.freeze({
  docker: ["docker", "build", "project", "messages"],
  build: ["build", "repository", "project", "messages", "terminal"],
  exporter: ["exporter", "project", "messages"],
  "png-to-svg": ["png-to-svg", "project", "messages"],
  quality: ["quality", "repository", "project", "build", "messages", "terminal"],
  repository: ["repository", "project", "messages", "terminal"],
  project: ["project", "messages", "terminal"],
  moderation: ["moderation", "project", "messages"],
  messages: ["messages"],
  terminal: ["terminal", "messages"]
});

export const SCRIPT_CONFIG_DEPENDENCIES = Object.freeze({
  repository: ["build", "exporter"],
  quality: ["docker"]
});

export const TOOLING_PRODUCT_CONTRACTS = Object.freeze({ "tooling/automation/repository/changelog.mjs": "src/helpers/version.ts", "tooling/automation/build/scripts/verify.mjs": "src/helpers/version.ts", "tooling/automation/build/distribution/release-publication.mjs": "src/helpers/version.ts", "tooling/automation/build/distribution/release-notes.mjs": "src/helpers/version.ts" });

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

export const CANONICAL_DEFINITIONS = Object.freeze({ TOOLING_LOG_ROOT: "tooling/shared/project/config/logging.mjs", COMMAND_LOG: "tooling/shared/project/config/logging.mjs", QUALITY_REPORT: "tooling/automation/quality/config/report.mjs", TERMINAL_OUTPUT: "tooling/shared/terminal/config/presentation.mjs", TERMINAL_SESSION: "tooling/shared/terminal/config/presentation.mjs", TEST_ROOT: "tooling/shared/project/config/paths.mjs", TEST_AREAS: "tooling/shared/project/config/paths.mjs", CURRENT_STAGE: "tooling/shared/project/config/stage.mjs", SOURCE_ROOTS: "tooling/shared/project/config/paths.mjs", RUST_OWNERS: "tooling/automation/quality/config/architecture.mjs", APPLICATION_OWNERS: "tooling/automation/quality/config/architecture.mjs", PROJECT_ROOT: "tooling/shared/project/config/paths.mjs", PRODUCT_NAME: "tooling/shared/project/config/manifest.mjs", PRODUCT_VERSION_PATTERN: "tooling/shared/project/config/manifest.mjs", COMMANDS: "tooling/automation/repository/config/commands.mjs", DISPATCHER: "tooling/automation/repository/config/commands.mjs", MANIFEST_PATH: "tooling/shared/project/config/paths.mjs", LOCK_PATH: "tooling/shared/project/config/paths.mjs", ASSET_PATHS: "tooling/shared/project/config/paths.mjs", SVG_ASSET_PATH: "tooling/shared/project/config/paths.mjs", TYPESCRIPT_PROJECTS: "tooling/shared/project/config/paths.mjs", BUILD_PATHS: "tooling/automation/build/config/paths.mjs", BUILD_PROCESS_POLICY: "tooling/automation/build/config/process.mjs", RELEASE_WORKFLOW: "tooling/automation/build/config/release.mjs", RELEASE_PUBLICATION: "tooling/automation/build/config/release.mjs", LINUX_ELECTRON_SANDBOX: "tooling/automation/build/config/process.mjs", COMMANDS_PATH: "tooling/automation/repository/config/commands.mjs", DISTRIBUTION_FIXTURE_ROOT: "tooling/shared/project/config/paths.mjs", WORKER_LAYOUT: "tooling/automation/build/config/paths.mjs", BUILD_CONFIG: "tooling/automation/build/config/packaging.mjs", GATES: "tooling/automation/quality/config/gates.mjs", DEFAULT_EXCLUDED_DIRECTORY_NAMES: "tooling/shared/project/config/exclusions.mjs", DEFAULT_EXCLUDED_RELATIVE_PREFIXES: "tooling/shared/project/config/exclusions.mjs" });

export const UI_OWNERS = Object.freeze({
  client: ["client"],
  components: ["components", "client"],
  pages: ["pages", "components", "client"],
  shell: ["shell", "pages", "components", "client"]
});
export const PUBLIC_ENTRY = /^src\/(?:event-stream\/stream|storage\/entry|runtime\/entry|jobs\/entry|helpers\/(?:decimal-conversion|gif|version)|constants\/(?:identity|chromium|units|png|gif|ico|ipc|worker|jobs|decimal|windows-shell|desktop-platform|background-image|splash-image|shortcut-keys))\.ts$/u;
export const SQL_LITERAL_PATTERN = /^\s*(?:SELECT\s+(?:.+\bFROM\b|\d+\b|['"*?])|INSERT\s+INTO\b|UPDATE\s+\w+\s+SET\b|DELETE\s+FROM\b|(?:CREATE|ALTER|DROP)\s+(?:TABLE|INDEX|VIEW|TRIGGER)\b|PRAGMA\s+\w+|COPY\s*\(|BEGIN(?:\s+(?:IMMEDIATE|TRANSACTION|DEFERRED|EXCLUSIVE)\b|\s*;)|(?:COMMIT|ROLLBACK)\s*;?\s*$)/isu;
export const SQL_TRANSACTION_COMMAND_PATTERN = /^\s*(?:BEGIN|COMMIT|ROLLBACK)\s*$/iu;
export const SQL_EXECUTION_METHODS = Object.freeze(["exec", "prepare", "run", "runAndReadAll"]);
