/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import assert from "node:assert/strict";
import { cargoCommand, cargoMetadata } from "../../../build/src/rust.mjs";
import { MEASUREMENT_NATIVE_MANIFEST, MEASUREMENT_NATIVE_PACKAGE } from "../../../repository/config/paths.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run } from "../../../repository/src/process.mjs";
import { verified } from "../../../messages/src/report.mjs";
import { RUST_OWNERS } from "../../config/architecture.mjs";

const graph = cargoMetadata();
const members = new Set(graph.workspace_members);
const names = new Map(graph.packages.map((pkg) => [pkg.id, pkg.name]));
assert.deepEqual([...members].map((id) => names.get(id)).sort(), Object.keys(RUST_OWNERS).sort());
for (const node of graph.resolve.nodes.filter((entry) => members.has(entry.id))) {
  const name = names.get(node.id);
  assert.ok(Object.hasOwn(RUST_OWNERS, name), name);
  for (const dependency of node.dependencies.filter((id) => members.has(id))) assert.ok(RUST_OWNERS[name].includes(names.get(dependency)), names.get(dependency));
}
const helper = JSON.parse(run(cargoCommand(), ["metadata", "--locked", "--format-version", "1", "--manifest-path", requirePath(MEASUREMENT_NATIVE_MANIFEST)], {
  encoding: "utf8",
  stdio: ["ignore", "pipe", "inherit"]
}).stdout);
assert.equal(helper.workspace_members.length, 1);
assert.equal(helper.packages.length, 1);
assert.equal(helper.packages[0].name, MEASUREMENT_NATIVE_PACKAGE);
assert.equal(helper.packages[0].dependencies.length, 0);
assert.deepEqual(helper.workspace_members, [helper.packages[0].id]);
verified("tooling.verify.cargo");
