/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS, WORKER_LAYOUT } from "../config/paths.mjs";
import { requirePath } from "../../repository/src/paths.mjs";
import { run } from "../../repository/src/process.mjs";
import { join } from "node:path";

export function cargoCommand() {
  return process.env[WORKER_LAYOUT.cargoEnvironment] || WORKER_LAYOUT.cargoCommand;
}

export function cargoMetadata(options = []) {
  requirePath(BUILD_PATHS.nativeLock);
  const result = run(cargoCommand(), ["metadata", "--locked", "--format-version", "1", "--manifest-path", requirePath(BUILD_PATHS.native), ...options], {
    encoding: "utf8",
    stdio: ["ignore", "pipe", "inherit"],
    maxBuffer: WORKER_LAYOUT.metadataMaxBufferBytes
  });
  return JSON.parse(result.stdout);
}

export function buildCompatibility(current) {
  const target = current ? [] : ["--target", WORKER_LAYOUT.windowsTarget];
  const { target_directory: directory } = cargoMetadata(["--no-deps"]);
  run(cargoCommand(), ["build", "--locked", "--release", "--package", WORKER_LAYOUT.compatibilityExecutable, ...target, "--manifest-path", requirePath(BUILD_PATHS.native)]);
  const executable = `${WORKER_LAYOUT.compatibilityExecutable}${!current || process.platform === "win32" ? ".exe" : ""}`;
  return requirePath(join(directory, ...(current ? [] : [WORKER_LAYOUT.windowsTarget]), "release", executable));
}
