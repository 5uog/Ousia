/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { BUILD_PATHS } from "../config/paths.mjs";
import { BUILD_CONFIG, INSTALLER_ARGS } from "../config/packaging.mjs";
import { builderArguments } from "../src/nsis.mjs";
import { absolute, requirePath } from "../../repository/src/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { run } from "../../repository/src/process.mjs";
import { MANIFEST_PATH, PROJECT_ROOT } from "../../repository/config/paths.mjs";
import messages from "../../messages/index.js";

const { main } = readJson(MANIFEST_PATH);
if (typeof main !== "string" || !main.startsWith(`${BUILD_PATHS.appOutput}/`)) throw new Error(messages.errorText("tooling.requirement", "package.json main"));
requirePath(main);
const builder = readJson("node_modules/electron-builder/package.json");
const bin = typeof builder.bin === "string" ? builder.bin : builder.bin?.[builder.name];
if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron-builder bin"));
const executable = requirePath(`node_modules/electron-builder/${bin}`);
const path = absolute(BUILD_PATHS.builderConfiguration);
mkdirSync(dirname(path), { recursive: true });
writeFileSync(path, `${JSON.stringify(BUILD_CONFIG, null, 2)}\n`);
run(process.execPath, builderArguments(executable, ["--projectDir", PROJECT_ROOT, "--config", path, ...INSTALLER_ARGS]));
