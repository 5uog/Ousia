/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { readJson } from "../../../repository/src/manifest.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { readFileSync } from "node:fs";
import { GATES } from "../../config/gates.mjs";
import { verified } from "../../../messages/src/report.mjs";
import { MANIFEST_PATH, LOCK_PATH } from "../../../repository/config/paths.mjs";

const manifest = readJson(MANIFEST_PATH);
const lock = readJson(LOCK_PATH);
const top = lock.packages[""];

for (const field of ["name", "version", "license"]) assert.equal(top[field], manifest[field], field);

assert.equal(lock.version, manifest.version);
assert.equal(lock.name, manifest.name);
assert.equal(manifest.name, manifest.productName.toLowerCase());
assert.deepEqual(top.engines, manifest.engines);
assert.equal(readFileSync(requirePath(".nvmrc"), "utf8").trim(), manifest.engines.node);
assert.equal(manifest.packageManager, `npm@${manifest.engines.npm}`);

for (const steps of Object.values(GATES)) {
  const names = steps.map((step) => step.name);
  assert.equal(new Set(names).size, names.length, names.join(", "));
  for (const step of steps) assert.ok(Object.hasOwn(manifest.scripts, step.name), step.name);
}

assert.equal(typeof manifest.version, "string");
assert.match(manifest.version, /^(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)\.(?:0|[1-9]\d*)(?:-rc\.[1-9]\d*)?$/u);

for (const [name, script] of Object.entries(manifest.scripts)) {
  if (/^(?:pre|post)(?:format|lint|verify|check|dev|build|typecheck)/u.test(name)) assert.ok(Object.hasOwn(manifest.scripts, name.replace(/^(?:pre|post)/u, "")), name);
  for (const match of script.matchAll(/(?:^|\s)node\s+([^\s]+\.[cm]?js)(?=\s|$)/gu)) requirePath(match[1]);

  for (const match of script.matchAll(/npm run ([\w:-]+)/gu))
    assert.ok(Object.hasOwn(manifest.scripts, match[1]), match[1]);
}

verified("tooling.verify.package");
