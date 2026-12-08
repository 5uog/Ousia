/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import assert from "node:assert/strict";
import { readJson } from "../../repository/src/metadata/manifest.mjs";
import { DEPENDENCY_DIRECTORY, LOCK_PATH, MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { absolute } from "../../repository/src/filesystem/paths.mjs";
import { BUILD_PATHS } from "../config/paths.mjs";
import { cargoMetadata } from "../src/native/rust.mjs";

const lock = readJson(LOCK_PATH);
const manifest = readJson(MANIFEST_PATH);
const direct = new Set(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }));

const npm = Object.entries(lock.packages).filter(([path]) => path !== "").map(([path, entry]) => {
  const packagePath = `${path}/${MANIFEST_PATH}`;
  const installed = existsSync(absolute(packagePath)) ? readJson(packagePath) : null;
  return { path, name: installed?.name ?? entry.name ?? path.split(`${DEPENDENCY_DIRECTORY}/`).at(-1), version: entry.version, license: installed?.license ?? entry.license ?? null, scope: entry.dev ? "development" : "runtime", optional: entry.optional === true, installed: installed !== null };
});

const graph = cargoMetadata();
const members = new Set(graph.workspace_members);
const cargo = graph.packages.filter(({ id }) => !members.has(id)).map(({ name, version, license, license_file, source }) => ({ name, version, license: license ?? null, licenseFile: license_file ?? null, source }));
const unresolved = [...npm.filter(({ license }) => !license), ...cargo.filter(({ license, licenseFile }) => !license && !licenseFile)];

const output = absolute(`${BUILD_PATHS.compatibilityOutput}/dependencies.json`);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify({ npm, cargo, unresolved }, null, 2)}\n`);

assert.deepEqual(unresolved.filter((entry) => "path" in entry && direct.has(entry.name) && entry.path === `${DEPENDENCY_DIRECTORY}/${entry.name}`), [], output);
assert.deepEqual(cargo.filter(({ license, licenseFile }) => !license && !licenseFile), [], output);
