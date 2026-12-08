/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { MANIFEST_PATH } from "../../../repository/config/paths.mjs";
import { ELECTRON_DEPENDENCY } from "../../config/paths.mjs";
import { readJson } from "../../../repository/src/metadata/manifest.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { run } from "../../../repository/src/execution/process.mjs";
import { sectionBoundary } from "../../../terminal/src/render.mjs";
import messages from "../../../messages/src/catalog.cjs";

const require = createRequire(import.meta.url);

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
    const manifest = readJson(`${ELECTRON_DEPENDENCY.directory}/${MANIFEST_PATH}`);
    const bin = manifest.bin?.[ELECTRON_DEPENDENCY.installer];
    if (typeof bin !== "string") throw new Error(messages.errorText("tooling.requirement", "electron install-electron"));

    sectionBoundary();
    run(process.execPath, [requirePath(`${ELECTRON_DEPENDENCY.directory}/${bin}`)]);
  }

  if (!installed()) throw new Error(messages.errorText("tooling.requirement", "electron executable"));
  return require("electron");
}
