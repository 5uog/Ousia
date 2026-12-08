/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_DIRECTORY_REMOVAL, BUILD_PATHS, WORKER_LAYOUT } from "../../config/paths.mjs";
import { copyFileSync, mkdirSync, rmSync } from "node:fs";
import { absolute, requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { run } from "../../../repository/src/execution/process.mjs";
import { join } from "node:path";
import { distribution } from "../distribution/distribution.mjs";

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

function buildNative(name) {
  const { rustTarget } = distribution();
  const { target_directory: directory } = cargoMetadata(["--no-deps"]);
  run(cargoCommand(), ["build", "--locked", "--release", "--package", name, "--target", rustTarget, "--manifest-path", requirePath(BUILD_PATHS.native)]);
  const executable = `${name}${process.platform === "win32" ? ".exe" : ""}`;
  return requirePath(join(directory, rustTarget, "release", executable));
}

export function buildCompatibility() {
  return buildNative(WORKER_LAYOUT.compatibilityExecutable);
}

export function buildWorker() {
  const source = buildNative(WORKER_LAYOUT.executable);
  const directory = absolute(BUILD_PATHS.workerOutput);

  rmSync(directory, BUILD_DIRECTORY_REMOVAL);
  mkdirSync(directory, { recursive: true });

  const destination = join(directory, `${WORKER_LAYOUT.executable}${process.platform === "win32" ? ".exe" : ""}`);
  copyFileSync(source, destination);
  return destination;
}
