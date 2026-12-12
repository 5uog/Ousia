/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { scriptDefinition } from "../../../../shared/repository/execution/commands.mjs";
import { COMMANDS, DISPATCHER } from "../../../../shared/repository/config/commands.mjs";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_VERSION_PATTERN } from "../../../../shared/repository/config/manifest.mjs";
import { requirePath } from "../../../../shared/repository/filesystem/paths.mjs";
import { readFileSync } from "node:fs";
import { GATES } from "../../config/gates.mjs";
import { verified } from "../../../../shared/messages/report.mjs";
import { MANIFEST_PATH, LOCK_PATH } from "../../../../shared/repository/config/paths.mjs";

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
assert.match(manifest.version, PRODUCT_VERSION_PATTERN);

assert.deepEqual(Object.keys(manifest.scripts).sort(), Object.keys(COMMANDS).sort());
requirePath(DISPATCHER);
for (const [name, steps] of Object.entries(COMMANDS)) {
  assert.equal(manifest.scripts[name], scriptDefinition(name, Object.hasOwn(GATES, name)));
  assert.ok(Array.isArray(steps) && steps.length > 0, name);

  for (const [command, ...args] of steps) {
    assert.ok(args.every((arg) => typeof arg === "string"), name);
    if (command === "node") requirePath(args[0]);
    else if (command === "script") assert.ok(Object.hasOwn(COMMANDS, args[0]), name);
    else if (command === "cli") assert.ok(Object.hasOwn(manifest.devDependencies, args[0]), name);
    else {
      assert.equal(command, "npm", name);
      assert.equal(args[0], "audit", name);
    }
  }
}

verified("tooling.verify.package");
