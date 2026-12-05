/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { DEPENDENCY_DIRECTORY, MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { requirePath } from "../../repository/src/paths.mjs";
import { run } from "../../repository/src/process.mjs";
import messages from "../../messages/src/catalog.cjs";

const require = createRequire(import.meta.url);
const electronDirectory = `${DEPENDENCY_DIRECTORY}/electron`;

function installed() {
  try {
    const executable = require("electron");
    return typeof executable === "string" && existsSync(executable);
  } catch {
    return false;
  }
}

export function electronExecutable() {
  if (!installed()) {
    const manifest = readJson(`${electronDirectory}/${MANIFEST_PATH}`);
    const bin = manifest.bin?.["install-electron"];
    if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron install-electron"));

    run(process.execPath, [requirePath(`${electronDirectory}/${bin}`)]);
  }

  if (!installed()) throw new Error(messages.errorText("tooling.requirement", "electron executable"));
  return require("electron");
}
