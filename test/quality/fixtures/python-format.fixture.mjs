/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { PROJECT_ROOT } from "../../../tooling/shared/project/config/paths.mjs";

const original = readFileSync(new URL("./python/original.py.txt", import.meta.url), "utf8");
const canonical = readFileSync(new URL("./python/canonical.py.txt", import.meta.url), "utf8");
const invalid = readFileSync(new URL("./python/invalid.py.txt", import.meta.url), "utf8");
const unusedImport = readFileSync(new URL("./python/unused-import.py.txt", import.meta.url), "utf8");

export const pythonFormatCases = {
  original,
  canonical,
  invalid,
  unusedImport,
  unusedImportCode: "F401",
  unusedImportDiagnostic: /F401/u,
  cleanDiagnostics: () => [],

  setup: {
    temporaryPrefix: "ousia-python-format-",
    dependency: "@astral-sh/ruff-wasm-nodejs",
    workspaceFiles: () => ["tooling/shared/project", "tooling/automation/repository/config/format/python.mjs", "tooling/automation/repository/python-source.mjs", "tooling/shared/messages", "src/config/app/data/terminal.json", "src/config/storage/data/paths.json"],
    dependenciesDirectory: "node_modules",
    formatter: "tooling/automation/repository/scripts/format/python.mjs",
    linter: "tooling/automation/quality/scripts/lint/python.mjs",
    validFilename: "first.py",
    invalidFilename: "second.py",
    checkArgument: "check"
  }
};

/** @param {import("node:test").TestContext} t */
export function createPythonFormatFixture(t) {
  const directory = mkdtempSync(join(tmpdir(), pythonFormatCases.setup.temporaryPrefix));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const { formatter, linter, dependency } = pythonFormatCases.setup;
  const require = createRequire(import.meta.url);

  for (const path of [...pythonFormatCases.setup.workspaceFiles(), formatter, linter]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const installed = join(directory, pythonFormatCases.setup.dependenciesDirectory, dependency);
  mkdirSync(dirname(installed), { recursive: true });
  cpSync(dirname(require.resolve(`${dependency}/package.json`)), installed, { recursive: true });

  function run(entry, ...args) {
    const result = spawnSync(process.execPath, [entry, ...args], { cwd: directory, encoding: "utf8" });
    assert.ifError(result.error);
    return result;
  }

  return {
    directory,
    format: (...args) => run(formatter, ...args),
    lint: () => run(linter)
  };
}
