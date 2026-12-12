/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { directoryLayoutError, dockerDirectoryLayoutError } from "../../inspection/layout.mjs";
import { moduleSpecifiers, packageName } from "../../inspection/modules.mjs";
import { containsEmbeddedSql } from "../../inspection/sql.mjs";
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { resolve, relative, sep, dirname } from "node:path";
import { createRequire, isBuiltin } from "node:module";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { BUILD_CONFIG } from "../../../build/config/packaging.mjs";
import { absolute, displayProjectPath } from "../../../../shared/repository/filesystem/paths.mjs";
import { pending, verified } from "../../../../shared/messages/report.mjs";
import { SOURCE_PATTERN, SOURCE_NAME_PATTERN, DOCKER_LAYOUT_ROOTS } from "../../config/repository.mjs";
import { PUBLIC_ENTRY, UI_OWNERS } from "../../config/architecture.mjs";
import { TOOLING_OWNER_ROOTS, TOOLING_OWNERS, SCRIPT_CONFIG_DEPENDENCIES, TOOLING_PRODUCT_CONTRACTS, CANONICAL_DEFINITIONS, APPLICATION_OWNERS, APPLICATION_EXTERNALS } from "../../config/architecture.mjs";
import { DEFAULT_EXCLUDED_DIRECTORY_NAMES } from "../../../../shared/repository/config/exclusions.mjs";
import { CURRENT_STAGE, STAGES } from "../../../../shared/repository/config/stage.mjs";
import { collectFiles, relativeToProject } from "../../../../shared/repository/filesystem/files.mjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { DOCKER_ENTRYPOINTS } from "../../../docker/config/entrypoints.mjs";
import { commandEntrypoints } from "../../../../shared/repository/execution/commands.mjs";
import { MANIFEST_PATH, SOURCE_ROOTS, TEST_ROOT } from "../../../../shared/repository/config/paths.mjs";

const ts = (await import("typescript")).default;
const root = absolute(BUILD_PATHS.source);
const paths = collectFiles([...SOURCE_ROOTS], (file) => SOURCE_PATTERN.test(file));
const raw = ts.readConfigFile(absolute(BUILD_PATHS.config), ts.sys.readFile);

assert.ok(!raw.error, messages.errorText("tooling.architecture.typescript"));

const parsed = ts.parseJsonConfigFileContent(raw.config, ts.sys, absolute("."));
const graph = new Map(paths.map((file) => [file, new Set()]));
const owner = (file) => relative(root, file).split(sep)[0];

function toolingOwner(path) {
  const match = Object.entries(TOOLING_OWNER_ROOTS).find(([, root]) => path.startsWith(`${root}/`));
  assert.ok(match, messages.errorText("tooling.architecture.import", path, path));

  const [owner, root] = match;
  return { owner, layer: path.slice(root.length + 1).split("/")[0] };
}

function connect(file, specifier) {
  const isProduct = relativeToProject(file).startsWith("src/");

  if (!specifier.startsWith(".")) {
    if (isProduct) {
      const from = owner(file);
      const name = packageName(specifier);
      assert.ok((isBuiltin(specifier) && ["app", "event-stream", "storage"].includes(from) && !["node:sqlite", "sqlite", "node:child_process", "child_process"].includes(specifier)) || APPLICATION_EXTERNALS[from]?.includes(name), messages.errorText("tooling.architecture.import", displayProjectPath(file), specifier));
    }
    return;
  }

  const resolution = ts.resolveModuleName(specifier, file, parsed.options, ts.sys).resolvedModule;
  let target = resolution?.resolvedFileName;
  if (!target && /\.[cm]?js$/u.test(file)) {
    try {
      target = createRequire(file).resolve(specifier);
    } catch {
      /* resolution fails below */
    }
  }

  if (!target && existsSync(resolve(dirname(file), specifier))) target = resolve(dirname(file), specifier);
  assert.ok(target, messages.errorText("tooling.architecture.import", displayProjectPath(file), specifier));
  target = resolve(target);

  if (isProduct) {
    if (owner(file) === "config" && relativeToProject(target) === MANIFEST_PATH) return;

    assert.ok(relativeToProject(target).startsWith("src/"), messages.errorText("tooling.architecture.import", displayProjectPath(file), displayProjectPath(target)));
    const from = owner(file),
      to = owner(target);
    assert.ok(APPLICATION_OWNERS[from]?.includes(to), messages.errorText("tooling.architecture.import", from, to));

    if (from === "ui" && to === "ui") {
      const fromLayer = relative(root, file).split(sep)[1];
      const toLayer = relative(root, target).split(sep)[1];
      assert.ok(UI_OWNERS[fromLayer]?.includes(toLayer), messages.errorText("tooling.architecture.import", displayProjectPath(file), displayProjectPath(target)));
    }

    if (from !== to && to !== "config") assert.ok(PUBLIC_ENTRY.test(relativeToProject(target)), messages.errorText("tooling.architecture.import", displayProjectPath(file), displayProjectPath(target)));
  }

  const fromPath = relativeToProject(file);
  const toPath = relativeToProject(target);
  if (fromPath.startsWith(`${TEST_ROOT}/`)) {
    assert.ok(toPath.startsWith(`${TEST_ROOT}/`) || /^(?:tooling|src)\//u.test(toPath), messages.errorText("tooling.architecture.import", fromPath, toPath));
  } else if (fromPath.startsWith("tooling/") && TOOLING_PRODUCT_CONTRACTS[fromPath] !== toPath) {
    assert.ok(toPath.startsWith("tooling/"), messages.errorText("tooling.architecture.import", fromPath, toPath));

    const { owner: from, layer: fromLayer } = toolingOwner(fromPath);
    const { owner: to, layer: toLayer } = toolingOwner(toPath);
    const allowedConfig = fromLayer === "scripts" && toLayer === "config" && SCRIPT_CONFIG_DEPENDENCIES[from]?.includes(to);

    assert.ok(TOOLING_OWNERS[from]?.includes(to) || allowedConfig, messages.errorText("tooling.architecture.import", fromPath, toPath));
    assert.ok(toLayer !== "scripts" || fromPath === toPath, messages.errorText("tooling.architecture.entrypoint", toPath));
  }

  if (graph.has(target)) graph.get(file).add(target);
}

for (const file of paths) {
  const path = relativeToProject(file);

  if (path.startsWith("src/") || path.startsWith("tooling/") || path.startsWith(`${TEST_ROOT}/`)) assert.ok(path.split("/").every((segment) => SOURCE_NAME_PATTERN.test(segment)), messages.errorText("tooling.architecture.source_name", path));
  const source = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  const testSource = path.startsWith(`${TEST_ROOT}/`);
  if (path.startsWith("src/") || testSource) assert.ok(!containsEmbeddedSql(source, testSource), messages.errorText("tooling.architecture.embedded_sql", displayProjectPath(file)));

  for (const specifier of moduleSpecifiers(file)) {
    connect(file, specifier);
  }
}

const visiting = new Set(),
  visited = new Set();

function walk(file) {
  assert.ok(!visiting.has(file), messages.errorText("tooling.architecture.cycle", displayProjectPath(file)));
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

for (const entry of [...commandEntrypoints(), ...DOCKER_ENTRYPOINTS]) {
  assert.ok(graph.has(absolute(entry)), messages.errorText("tooling.architecture.unreachable_tool", entry));
  mark(absolute(entry));
}

const msiHook = absolute(BUILD_CONFIG.msiProjectCreated);
assert.ok(graph.has(msiHook), messages.errorText("tooling.architecture.unreachable_tool", msiHook));
mark(msiHook);

for (const file of paths.filter((file) => relativeToProject(file).startsWith(`${TEST_ROOT}/`) && /\.test\.[cm]js$/u.test(file))) mark(file);

const definitions = new Map(Object.keys(CANONICAL_DEFINITIONS).map((name) => [
  name,
  []
]));

for (const file of paths.filter((file) => relativeToProject(file).startsWith("tooling/") || relativeToProject(file).startsWith(`${TEST_ROOT}/`))) {
  assert.ok(reachable.has(file), messages.errorText("tooling.architecture.unreachable_tool", displayProjectPath(file)));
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

if (CURRENT_STAGE < STAGES.desktop) {
  pending(messages.logText("tooling.pending.architecture"));
} else {
  /** @param {string} directory */
  function verifyLayout(directory) {
    const entries = readdirSync(directory, { withFileTypes: true });
    const files = entries.filter((entry) => entry.isFile());
    const folders = entries.filter((entry) => entry.isDirectory() && !DEFAULT_EXCLUDED_DIRECTORY_NAMES.includes(entry.name));

    const location = relativeToProject(directory);
    const names = files.map(({ name }) => name);
    const dockerOwned = DOCKER_LAYOUT_ROOTS.some((root) => location === root || location.startsWith(`${root}/`));
    const failure = directoryLayoutError(names) || (dockerOwned ? dockerDirectoryLayoutError(names, folders.length) : null);

    if (failure) assert.fail(messages.errorText(failure, location));

    for (const folder of folders) verifyLayout(resolve(directory, folder.name));
  }

  assert.ok(existsSync(root), messages.errorText("tooling.architecture.source_missing"));
  verifyLayout(root);
  for (const directory of SOURCE_ROOTS.filter((path) => path !== BUILD_PATHS.source && !SOURCE_PATTERN.test(path))) verifyLayout(absolute(directory));

  reachable.clear();
  for (const entry of [BUILD_PATHS.main, BUILD_PATHS.preload, BUILD_PATHS.splashPreload, BUILD_PATHS.renderer, BUILD_PATHS.splashRenderer, BUILD_PATHS.document]) {
    mark(absolute(entry));
  }

  for (const file of paths.filter((file) => relativeToProject(file).startsWith("src/") && !file.endsWith(".d.ts"))) {
    assert.ok(reachable.has(file), messages.errorText("tooling.architecture.unreachable", displayProjectPath(file)));
  }
}

verified("tooling.verify.architecture");
