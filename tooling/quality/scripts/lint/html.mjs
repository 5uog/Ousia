/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { HtmlValidate } from "html-validate";
import { readJson } from "../../../repository/src/manifest.mjs";
import { collectFiles } from "../../../repository/src/files.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { verified } from "../../../messages/src/report.mjs";

requirePath(BUILD_PATHS.document);
const validator = new HtmlValidate(readJson(".htmlvalidate.json"));
for (const file of collectFiles(["src/ui"], (name) => name.endsWith(".html"))) {
  const report = await validator.validateFile(file);
  assert.ok(report.valid, JSON.stringify(report.results));
}
verified("tooling.verify.html");
