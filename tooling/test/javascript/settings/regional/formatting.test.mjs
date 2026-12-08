/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { test } from "node:test";
import { join } from "node:path";
import { createRequire } from "node:module";
import messages from "../../../../messages/src/catalog.cjs";
import { compileSources } from "../../fixtures/compile.fixture.mjs";

const root = compileSources(["config", "ui/client/calculation"]);
const load = createRequire(import.meta.url);
const { formatDecimal } = load(join(root, "src/ui/client/calculation/decimal-format.js"));
const { LANGUAGES } = load(join(root, "src/config/settings/appearance/appearance.js"));

test(messages.logText("test.settings.regional.decimal-display"), () => {
  const cases = [
    ["0", "0"],
    ["0.000", "0.000"],
    ["1234567.0001", "1,234,567.0001"],
    ["-1234567.0001", "−1,234,567.0001"],
    ["-0.000000000000000001", "−0.000000000000000001"],
    ["900719925474099312345678901234567890.123456789012345678", "900,719,925,474,099,312,345,678,901,234,567,890.123456789012345678"]
  ];

  for (const language of LANGUAGES) {
    for (const [value, expected] of cases) assert.equal(formatDecimal(value, language), expected);
  }
});
