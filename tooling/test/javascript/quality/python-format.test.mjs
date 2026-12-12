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
import { pythonFormatCases as testData } from "../fixtures/quality/python-format.fixture.mjs";

const original = testData.setup.original;
const canonical = testData.setup.canonical;

test(messages.logText("test.python-format.canonical"), () => {
  withPythonWorkspace((workspace) => {
    assert.equal(workspace.format(original), canonical);
  });
});

test(messages.logText("test.python-format.invalid"), () => {
  const samples = testData.pythonFormatInvalid;
  withPythonWorkspace((workspace) => {
    assert.throws(() => workspace.format(samples.format));
    assert.equal(workspace.format(canonical), canonical);
  });
});

test(messages.logText("test.python-format.lint"), () => {
  const samples = testData.pythonFormatLint;
  withPythonWorkspace((workspace) => {
    assert.deepEqual(workspace.check(canonical), samples.expectedCheck());
    assert.ok(workspace.check(samples.check).some(({ code }) => code === "F401"));
    assert.ok(workspace.check(samples.check2).length > 0);
  });
});

function fixture(t) {
  const directory = mkdtempSync(join(tmpdir(), testData.setup.joinSecond));
  t.after(() => rmSync(directory, { recursive: true, force: true }));

  const formatter = "tooling/repository/scripts/format/python.mjs";
  const linter = "tooling/quality/scripts/lint/python.mjs";
  const dependency = testData.setup.dependency;
  const require = createRequire(import.meta.url);

  for (const path of [testData.setup.sample, testData.setup.sampleSrc, testData.setup.sampleMessages, "src/config/app/data/terminal.json", "src/config/storage/data/paths.json", formatter, linter]) {
    const destination = join(directory, path);
    mkdirSync(dirname(destination), { recursive: true });
    cpSync(join(PROJECT_ROOT, path), destination, { recursive: true });
  }

  const installed = join(directory, testData.setup.joinSecondNodeModules, dependency);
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
  const samples = testData.pythonFormatCommands;
  const { directory, format, lint } = fixture(t);
  const source = join(directory, samples.joinSecond);
  const invalid = join(directory, samples.joinSecondSecondPy);
  writeFileSync(source, original);

  const check = format(samples.format);
  assert.equal(check.status, 1, check.stderr);
  assert.equal(readFileSync(source, "utf8"), original);

  writeFileSync(invalid, samples.writeFileSyncSecond);
  const failure = format();
  assert.equal(failure.status, 1, failure.stderr);
  assert.equal(readFileSync(source, "utf8"), original);
  rmSync(invalid);

  const rewrite = format();
  assert.equal(rewrite.status, 0, rewrite.stderr);
  assert.equal(readFileSync(source, "utf8"), canonical);
  assert.equal(format(samples.format).status, 0);
  assert.equal(lint().status, 0);

  writeFileSync(source, samples.writeFileSyncSecond2);
  const violation = lint();
  assert.equal(violation.status, 1, violation.stderr);
  assert.match(violation.stderr, samples.expectedStderr());
});
