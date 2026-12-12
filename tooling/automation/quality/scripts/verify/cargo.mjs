/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { cargoMetadata } from "../../../build/rust.mjs";
import { verified } from "../../../../shared/messages/report.mjs";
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

verified("tooling.verify.cargo");
