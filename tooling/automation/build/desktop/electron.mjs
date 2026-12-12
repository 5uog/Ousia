/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createRequire } from "node:module";
import { existsSync } from "node:fs";
import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import { CONTAINER_COMPATIBILITY } from "../config/process.mjs";
import { ELECTRON_DEPENDENCY } from "../config/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { run } from "../../../shared/repository/execution/process.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import messages from "../../../shared/messages/catalog.cjs";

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

/**
 * @param {string} executable
 * @param {string[]} args
 * @param {NodeJS.Platform} platform
 * @param {NodeJS.ProcessEnv} environment
 */
export function developmentElectronCommand(executable, args, platform = process.platform, environment = process.env) {
  const policy = CONTAINER_COMPATIBILITY;
  if (platform !== "linux" || environment[policy.environment] !== policy.enabled) return { executable, args };

  const containerArgs = [policy.sandboxArgument, ...args];
  if (environment[policy.displayEnvironment]) return { executable, args: containerArgs };

  return {
    executable: policy.displayCommand,
    args: [...policy.displayArguments, executable, ...containerArgs]
  };
}
