/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { PROJECT_ROOT } from "../../../repository/config/paths.mjs";
import { withPythonWorkspace } from "../../../repository/src/python-source.mjs";
import messages from "../../../messages/src/catalog.cjs";

const original = "def sample(flag):\n    value = 'first'\n\n    if flag:\n        return value\n\n    return 'second'\n";
const canonical = "def sample(flag):\n  value = 'first'\n\n  if flag:\n    return value\n\n  return 'second'\n";

test(messages.logText("test.python-format.canonical"), () => {
  withPythonWorkspace((workspace) => {
    assert.equal(workspace.format(original), canonical);
  });
});

test(messages.logText("test.python-format.invalid"), () => {
  withPythonWorkspace((workspace) => {
    assert.throws(() => workspace.format("if :\n"));
    assert.equal(workspace.format(canonical), canonical);
  });
});

test(messages.logText("test.python-format.lint"), () => {
  withPythonWorkspace((workspace) => {
    assert.deepEqual(workspace.check(canonical), []);
    assert.ok(workspace.check("import os\n").some(({ code }) => code === "F401"));
    assert.ok(workspace.check("if :\n").length > 0);
  });
});

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), "ousia-python-format-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const formatter = "tooling/repository/scripts/format/python.mjs";
  const linter = "tooling/quality/scripts/lint/python.mjs";
  const dependency = "@astral-sh/ruff-wasm-nodejs";
  const require = createRequire(import.meta.url);

  for (const path of ["tooling/repository/config", "tooling/repository/src", "tooling/messages", "src/config/app/data/terminal.json", "src/config/storage/data/paths.json", formatter, linter]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const installed = join(directory, "node_modules", dependency);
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

test(messages.logText("test.python-format.commands"), (t) => {
  const { directory, format, lint } = fixture(t);
  const source = join(directory, "first.py");
  const invalid = join(directory, "second.py");
  writeFileSync(source, original);

  const check = format("check");
  assert.equal(check.status, 1, check.stderr);
  assert.equal(readFileSync(source, "utf8"), original);

  writeFileSync(invalid, "if :\n");
  const failure = format();
  assert.equal(failure.status, 1, failure.stderr);
  assert.equal(readFileSync(source, "utf8"), original);
  rmSync(invalid);

  const rewrite = format();
  assert.equal(rewrite.status, 0, rewrite.stderr);
  assert.equal(readFileSync(source, "utf8"), canonical);
  assert.equal(format("check").status, 0);
  assert.equal(lint().status, 0);

  writeFileSync(source, "import os\n");
  const violation = lint();
  assert.equal(violation.status, 1, violation.stderr);
  assert.match(violation.stderr, /F401/u);
});
