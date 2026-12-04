/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { existsSync } from "node:fs";
import { join } from "node:path";
import { readJson } from "../src/manifest.mjs";
import { absolute } from "../src/paths.mjs";
import { run } from "../src/process.mjs";
import { requireDevelopmentDependencies } from "../src/dependencies.mjs";
import { MANIFEST_PATH } from "../config/paths.mjs";
import messages from "../../messages/src/catalog.cjs";

try {
  requireDevelopmentDependencies();
  const [name, ...args] = process.argv.slice(2);
  const { devDependencies } = readJson(MANIFEST_PATH);
  if (!Object.hasOwn(devDependencies, name)) throw new Error(messages.errorText("tooling.invalid", name));
  const directory = `node_modules/${name}`;
  const manifest = readJson(`${directory}/package.json`);
  const bin = typeof manifest.bin === "string" ? manifest.bin : manifest.bin?.[name];
  if (typeof bin !== "string" || !existsSync(absolute(join(directory, bin)))) throw new Error(messages.errorText("tooling.dependencies.incomplete", name));
  run(process.execPath, [absolute(join(directory, bin)), ...args]);
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
