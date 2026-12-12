/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { withPythonWorkspace } from "../../../tooling/repository/src/python-source.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { createPythonFormatFixture, pythonFormatCases as testData } from "../fixtures/quality/python-format.fixture.mjs";

const original = testData.original;
const canonical = testData.canonical;

test(messages.logText("test.python-format.canonical"), () => {
  withPythonWorkspace((workspace) => {
    assert.equal(workspace.format(original), canonical);
  });
});

test(messages.logText("test.python-format.invalid"), () => {
  withPythonWorkspace((workspace) => {
    assert.throws(() => workspace.format(testData.invalid));
    assert.equal(workspace.format(canonical), canonical);
  });
});

test(messages.logText("test.python-format.lint"), () => {
  withPythonWorkspace((workspace) => {
    assert.deepEqual(workspace.check(canonical), testData.cleanDiagnostics());
    assert.ok(workspace.check(testData.unusedImport).some(({ code }) => code === testData.unusedImportCode));
    assert.ok(workspace.check(testData.invalid).length > 0);
  });
});

test(messages.logText("test.python-format.commands"), (t) => {
  const samples = testData.setup;
  const { directory, format, lint } = createPythonFormatFixture(t);
  const source = join(directory, samples.validFilename);
  const invalid = join(directory, samples.invalidFilename);
  writeFileSync(source, original);

  const check = format(samples.checkArgument);
  assert.equal(check.status, 1, check.stderr);
  assert.equal(readFileSync(source, "utf8"), original);

  writeFileSync(invalid, testData.invalid);
  const failure = format();
  assert.equal(failure.status, 1, failure.stderr);
  assert.equal(readFileSync(source, "utf8"), original);
  rmSync(invalid);

  const rewrite = format();
  assert.equal(rewrite.status, 0, rewrite.stderr);
  assert.equal(readFileSync(source, "utf8"), canonical);
  assert.equal(format(samples.checkArgument).status, 0);
  assert.equal(lint().status, 0);

  writeFileSync(source, testData.unusedImport);
  const violation = lint();
  assert.equal(violation.status, 1, violation.stderr);
  assert.match(violation.stderr, testData.unusedImportDiagnostic);
});
