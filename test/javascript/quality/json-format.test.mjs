/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { parseJsonSource } from "../../../tooling/repository/src/json-source.mjs";
import messages from "../../../tooling/messages/src/catalog.cjs";
import { jsonFormatCases as testData } from "../fixtures/quality/json-format.fixture.mjs";

test(messages.logText("test.json-format.unique_keys"), () => {
  assert.doesNotThrow(() => parseJsonSource(testData.validJson));
  assert.doesNotThrow(() => parseJsonSource(testData.validJsonc, true));

  for (const source of testData.duplicateJson()) {
    assert.throws(() => parseJsonSource(source), { name: "SyntaxError", message: messages.errorText("tooling.format.json.duplicate_key", testData.duplicateKey) });
  }

  assert.throws(() => parseJsonSource(testData.duplicateJsonc, true), { name: "SyntaxError", message: messages.errorText("tooling.format.json.duplicate_key", testData.duplicateKey) });
  assert.throws(() => parseJsonSource(testData.malformedJson), SyntaxError);
});
