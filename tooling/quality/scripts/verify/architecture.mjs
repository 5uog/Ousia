/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { moduleSpecifiers } from "../../src/modules.mjs";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRequire } from "node:module";
import { absolute } from "../../../repository/src/paths.mjs";
import { verified } from "../../../messages/src/report.mjs";
import { SOURCE_PATTERN } from "../../config/policy.mjs";
import { TOOLING_OWNERS, SCRIPT_CONFIG_DEPENDENCIES, CANONICAL_DEFINITIONS } from "../../config/architecture.mjs";
import { readJson } from "../../../repository/src/manifest.mjs";
import { collectFiles, relativeToProject } from "../../../repository/src/files.mjs";
import messages from "../../../messages/index.js";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import ts from "typescript";

const paths = collectFiles(["tooling", "eslint.config.mjs"], (file) => SOURCE_PATTERN.test(file));
const graph = new Map(paths.map((file) => [file, new Set()]));

function connect(file, specifier) {
  if (!specifier.startsWith(".")) return;
  const target = resolve(createRequire(file).resolve(specifier));
  const fromPath = relativeToProject(file);
  const toPath = relativeToProject(target);
  if (fromPath.startsWith("tests/")) {
    assert.ok(/^(?:tests|tooling|src)\//u.test(toPath), `${fromPath}: ${toPath}`);
  }
  if (fromPath.startsWith("tooling/")) {
    assert.ok(toPath.startsWith("tooling/"), `${fromPath}: ${toPath}`);
    const [, from, fromLayer] = fromPath.split("/");
    const [, to, toLayer] = toPath.split("/");
    const allowedConfig = fromLayer === "scripts" && toLayer === "config" && SCRIPT_CONFIG_DEPENDENCIES[from]?.includes(to);
    assert.ok(TOOLING_OWNERS[from]?.includes(to) || allowedConfig, `${fromPath}: ${toPath}`);
    assert.ok(toLayer !== "scripts" || fromPath === toPath, messages.errorText("tooling.architecture.entrypoint", toPath));
  }

  if (graph.has(target)) graph.get(file).add(target);
}

for (const file of paths) {
  for (const specifier of moduleSpecifiers(file)) {
    connect(file, specifier);
  }
}

const visiting = new Set(),
  visited = new Set();

function walk(file) {
  assert.ok(!visiting.has(file), messages.errorText("tooling.architecture.cycle", file));
  if (visited.has(file)) return;

  visiting.add(file);

  for (const target of graph.get(file)) walk(target);

  visiting.delete(file);
  visited.add(file);
}

for (const file of paths) walk(file);

const reachable = new Set();

function mark(file) {
  if (reachable.has(file) || !graph.has(file)) return;
  reachable.add(file);

  for (const target of graph.get(file)) mark(target);
}

const scripts = readJson(MANIFEST_PATH).scripts;

for (const script of Object.values(scripts)) {
  for (const match of script.matchAll(/(?:^|\s)node\s+([^\s]+\.[cm]?js)(?=\s|$)/gu)) mark(absolute(match[1]));
}

for (const file of paths.filter((file) => /^tests\/[^/]+\.test\.mjs$/u.test(relativeToProject(file)))) mark(file);

const definitions = new Map(Object.keys(CANONICAL_DEFINITIONS).map((name) => [
  name,
  []
]));

for (const file of paths.filter((file) => relativeToProject(file).startsWith("tooling/"))) {
  assert.ok(reachable.has(file), messages.errorText("tooling.architecture.unreachable_tool", file));
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);

  for (const statement of source.statements) {
    if (!ts.isVariableStatement(statement)) continue;

    for (const declaration of statement.declarationList.declarations) {
      if (ts.isIdentifier(declaration.name) && definitions.has(declaration.name.text)) {
        definitions.get(declaration.name.text).push(relativeToProject(file));
      }
    }
  }
}

for (const [name, expected] of Object.entries(CANONICAL_DEFINITIONS)) {
  assert.deepEqual(definitions.get(name), [expected], name);
}

verified("tooling.verify.architecture");
