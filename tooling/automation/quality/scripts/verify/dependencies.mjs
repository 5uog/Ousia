/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../../shared/messages/cli-language.mjs";

import assert from "node:assert/strict";
import { readJson } from "../../../../shared/repository/metadata/manifest.mjs";
import { moduleSpecifiers, packageName } from "../../inspection/modules.mjs";
import { existsSync } from "node:fs";
import { createRequire, isBuiltin } from "node:module";
import { absolute } from "../../../../shared/repository/filesystem/paths.mjs";
import { collectFiles, relativeToProject } from "../../../../shared/repository/filesystem/files.mjs";
import { SOURCE_PATTERN } from "../../config/repository.mjs";
import { verified } from "../../../../shared/messages/report.mjs";
import { npmCommand } from "../../../../shared/repository/execution/process.mjs";
import messages from "../../../../shared/messages/catalog.cjs";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH, LOCK_PATH, SOURCE_ROOTS } from "../../../../shared/repository/config/paths.mjs";

const manifest = readJson(MANIFEST_PATH);
const lock = readJson(LOCK_PATH);
const dependencies = { ...manifest.dependencies, ...manifest.devDependencies };

for (const group of ["dependencies", "devDependencies", "optionalDependencies"])
  assert.deepEqual(lock.packages[""][group] ?? {}, manifest[group] ?? {}, group);

const missing = [];

for (const [name, version] of Object.entries(dependencies)) {
  const entry = lock.packages[`${DEPENDENCY_DIRECTORY}/${name}`];
  assert.ok(entry, name);
  assert.match(version, /^\d+\.\d+\.\d+(?:-[\w.-]+)?$/u, name);
  assert.equal(entry.version, version, name);
  assert.ok(entry.integrity || entry.link, name);

  const installedManifest = `${DEPENDENCY_DIRECTORY}/${name}/${MANIFEST_PATH}`;
  if (!existsSync(absolute(installedManifest))) missing.push(name);
  else assert.equal(readJson(installedManifest).version, version, name);
}

assert.equal(missing.length, 0, messages.errorText("tooling.dependencies.missing", missing.join(", ")));

const names = new Set(Object.keys(dependencies));

function inspect(file, specifier) {
  if (specifier.startsWith(".") || isBuiltin(specifier)) return;

  const name = packageName(specifier);
  assert.ok(names.has(name), messages.errorText("tooling.dependencies.import", relativeToProject(file), specifier));
  createRequire(file).resolve(specifier);
}

for (const file of collectFiles([...SOURCE_ROOTS], (name) => SOURCE_PATTERN.test(name))) {
  for (const specifier of moduleSpecifiers(file)) {
    inspect(file, specifier);
  }
}

npmCommand(["ls", "--all"], {
  stdio: ["ignore", "inherit", "inherit"]
});

verified("tooling.verify.dependencies");
