/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { HtmlValidate } from "html-validate";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME } from "../../../../shared/repository/config/manifest.mjs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { createDocuments } from "../../../build/desktop/documents.mjs";
import { collectFiles } from "../../../../shared/repository/filesystem/files.mjs";
import { verified } from "../../../../shared/messages/report.mjs";
import messages from "../../../../shared/messages/catalog.cjs";

assert.equal(collectFiles(["src"], (file) => file.endsWith(".html")).length, 0, messages.errorText("tooling.html.handwritten"));
const files = readJson(BUILD_PATHS.desktopFiles);
const documents = await createDocuments();
const validator = new HtmlValidate(readJson(".htmlvalidate.json"));
assert.deepEqual(Object.keys(documents).sort(), [files.html, files.splash].sort());
for (const [file, markup] of Object.entries(documents)) {
  const report = await validator.validateString(markup, file);
  assert.ok(report.valid, JSON.stringify(report.results));
  assert.match(markup, /<!doctype html>/iu, file);
  assert.ok(markup.includes(`<title>${PRODUCT_NAME}</title>`), file);
  assert.doesNotMatch(markup, /\son[a-z]+\s*=|javascript:/iu, file);
}
verified("tooling.verify.html");
