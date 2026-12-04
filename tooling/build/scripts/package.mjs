/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { mkdirSync, writeFileSync, readFileSync, createReadStream, statSync, rmSync } from "node:fs";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { findPackageJSON } from "node:module";
import assert from "node:assert/strict";
import { BUILD_PATHS } from "../config/paths.mjs";
import { BUILD_CONFIG, INSTALLER_ARGS } from "../config/packaging.mjs";
import { builderArguments } from "../src/nsis.mjs";
import { absolute, requirePath } from "../../repository/src/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { run } from "../../repository/src/process.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

const { main } = readJson(MANIFEST_PATH);
if (typeof main !== "string" || !main.startsWith(`${BUILD_PATHS.appOutput}/`)) throw new Error(messages.errorText("tooling.requirement", "package.json main"));
requirePath(main);
const builderPath = findPackageJSON("electron-builder", import.meta.url);
assert.ok(builderPath);
const builder = JSON.parse(readFileSync(builderPath, "utf8"));
assert.equal(builder.name, "electron-builder");
const bin = typeof builder.bin === "string" ? builder.bin : builder.bin?.[builder.name];
if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron-builder bin"));
const executable = requirePath(join(dirname(builderPath), bin));
const path = absolute(BUILD_PATHS.builderConfiguration);
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, `${JSON.stringify(BUILD_CONFIG, null, 2)}\n`);
rmSync(absolute(BUILD_PATHS.distributionReport), { force: true });
run(process.execPath, builderArguments(executable, ["--projectDir", PROJECT_ROOT, "--config", path, ...INSTALLER_ARGS]));

const manifest = readJson(MANIFEST_PATH);
const installer = `${BUILD_CONFIG.directories.output}/${BUILD_CONFIG.win.artifactName.replace("${version}", manifest.version).replace("${arch}", "x64").replace("${ext}", "exe")}`;
const executablePath = `${BUILD_CONFIG.directories.output}/win-unpacked/${manifest.productName}.exe`;
const files = [];
for (const file of [installer, executablePath]) {
  const path = requirePath(file);
  const hash = createHash("sha256");
  for await (const chunk of createReadStream(path)) hash.update(chunk);
  files.push({ file, size: statSync(path).size, sha256: hash.digest("hex") });
}
writeFileSync(absolute(BUILD_PATHS.distributionReport), `${JSON.stringify({ version: manifest.version, files }, null, 2)}\n`);
