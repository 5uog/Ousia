/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import assert from "node:assert/strict";
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { join } from "node:path";
import { NPM_PROBE_PATH, NPM_PROBE_SOURCE_PATH, NPM_PROBE_OPTIONS } from "../../config/provisioning.mjs";
import { MANIFEST_PATH } from "../../../../shared/repository/config/paths.mjs";

const [root, work, npmDirectory] = process.argv.slice(2);
const { consumer, fixture, sourceDirectory: sourceName, consumerDirectory: consumerName } = JSON.parse(readFileSync(join(root, NPM_PROBE_PATH), "utf8"));
const source = JSON.parse(readFileSync(join(root, NPM_PROBE_SOURCE_PATH), "utf8"));

const npm = JSON.parse(readFileSync(join(npmDirectory, MANIFEST_PATH), "utf8"));
const npmCli = join(npmDirectory, npm.bin.npm);
const sourceDirectory = join(work, sourceName);
const consumerDirectory = join(work, consumerName);

/** @param {string} directory @param {string[]} args */
function runNpm(directory, args) {
  execFileSync(process.execPath, [npmCli, ...args, ...NPM_PROBE_OPTIONS], { cwd: directory, stdio: "inherit" });
}

mkdirSync(sourceDirectory);
mkdirSync(consumerDirectory);
writeFileSync(join(sourceDirectory, MANIFEST_PATH), JSON.stringify(source));
copyFileSync(join(root, fixture), join(sourceDirectory, source.main));

runNpm(sourceDirectory, ["pack", "--pack-destination", work]);

const archive = `${source.name}-${source.version}.tgz`;
const consumerManifest = join(consumerDirectory, MANIFEST_PATH);
writeFileSync(consumerManifest, JSON.stringify({
  ...consumer,
  dependencies: { [source.name]: `file:../${archive}` }
}));

runNpm(consumerDirectory, ["install", "--package-lock-only"]);
runNpm(consumerDirectory, ["ci"]);

const actual = createRequire(consumerManifest)(source.name);
const expected = createRequire(import.meta.url)(join(root, fixture));
assert.deepEqual(actual, expected);
