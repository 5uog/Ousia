/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync, rmSync, writeFileSync } from "node:fs";
import { formatRustSource, rustFormatArguments } from "../../../tooling/repository/src/rust-source.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { createRustFormatFixture, rustFormatCases as testData } from "../fixtures/quality/rust-format.fixture.mjs";

test(messages.logText("test.rust-format.budget"), () => {
  for (const source of [testData.compact, testData.expanded, testData.invalid]) {
    const width = rustFormatArguments(source).map((arg) => arg.match(testData.widthArgument)).find(Boolean);
    assert.ok(width);
    assert.ok(Number(width[1]) > Buffer.byteLength(source));
  }
});

test(messages.logText("test.rust-format.canonical"), () => {
  assert.equal(formatRustSource(testData.compact), testData.compact);
  assert.equal(formatRustSource(testData.expanded), testData.compact);
  assert.throws(() => formatRustSource(testData.invalid));
});

test(messages.logText("test.rust-format.commands"), (t) => {
  const { source, malformedSource, format, editor } = createRustFormatFixture(t);
  writeFileSync(source, testData.expanded);

  const check = format(testData.setup.checkArgument);
  assert.equal(check.status, 1, check.stderr);
  assert.equal(readFileSync(source, "utf8"), testData.expanded);

  writeFileSync(malformedSource, testData.invalid);
  const failure = format();
  assert.equal(failure.status, 1, failure.stderr);
  assert.equal(readFileSync(source, "utf8"), testData.expanded);
  rmSync(malformedSource);

  const rewrite = format();
  assert.equal(rewrite.status, 0, rewrite.stderr);
  assert.equal(readFileSync(source, "utf8"), testData.compact);
  assert.equal(format(testData.setup.checkArgument).status, 0);

  const editorResult = editor(testData.expanded);
  assert.equal(editorResult.status, 0, editorResult.stderr);
  assert.equal(editorResult.stdout, testData.compact);
});
