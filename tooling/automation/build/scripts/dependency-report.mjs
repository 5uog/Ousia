/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import assert from "node:assert/strict";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { DEPENDENCY_DIRECTORY, LOCK_PATH, MANIFEST_PATH, PROJECT_ROOT } from "../../../shared/repository/config/paths.mjs";
import { absolute } from "../../../shared/repository/filesystem/paths.mjs";
import { BUILD_METADATA } from "../config/paths.mjs";
import { npmInventory } from "../distribution/dependencies.mjs";
import { cargoMetadata } from "../rust.mjs";

const lock = readJson(LOCK_PATH);
const manifest = readJson(MANIFEST_PATH);
const direct = new Set(Object.keys({ ...manifest.dependencies, ...manifest.devDependencies }));

const npm = npmInventory(PROJECT_ROOT, lock.packages);

const graph = cargoMetadata();
const members = new Set(graph.workspace_members);

const cargo = graph.packages.filter(({ id }) => !members.has(id)).map(({ name, version, license, license_file, source }) => ({ name, version, license: license ?? null, licenseFile: license_file ?? null, source }));
const unresolved = [...npm.filter(({ license }) => !license), ...cargo.filter(({ license, licenseFile }) => !license && !licenseFile)];

const output = absolute(BUILD_METADATA.dependencyReport);
mkdirSync(dirname(output), { recursive: true });
writeFileSync(output, `${JSON.stringify({ npm, cargo, unresolved }, null, BUILD_METADATA.indentation)}\n`);

assert.deepEqual(unresolved.filter((entry) => "path" in entry && direct.has(entry.name) && entry.path === `${DEPENDENCY_DIRECTORY}/${entry.name}`), [], output);
assert.deepEqual(cargo.filter(({ license, licenseFile }) => !license && !licenseFile), [], output);
