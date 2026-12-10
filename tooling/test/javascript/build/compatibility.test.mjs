/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SBOM } from "../../../build/config/sbom.mjs";
import { readFileSync, rmSync } from "node:fs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { MSI_SCRIPT_PATHS } from "../../../build/config/packaging.mjs";
import { CONTAINER_COMPATIBILITY } from "../../../build/config/process.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { temporaryDirectory } from "../../../repository/src/filesystem/temporary.mjs";
import { run } from "../../../repository/src/execution/process.mjs";

import { waitForBuildIdle } from "../../../build/src/processes/availability.mjs";
import { electronExecutable } from "../../../build/src/desktop/electron.mjs";
import { buildCompatibility } from "../../../build/src/rust.mjs";

const executable = buildCompatibility();
run(executable, ["math"]);
const directory = temporaryDirectory("compatibility");
const scripts = MSI_SCRIPT_PATHS.map((path) => ({ path, sha256: createHash("sha256").update(readFileSync(requirePath(path))).digest("hex") }));
const packageRoot = process.argv.includes("--packaged") ? requirePath(join(distribution().resources, SBOM.archive)) : "development";
try {
  const electron = electronExecutable();
  const args = process.platform === "linux" && process.env[CONTAINER_COMPATIBILITY.environment] === CONTAINER_COMPATIBILITY.enabled ? [CONTAINER_COMPATIBILITY.sandboxArgument] : [];

  for (const mode of ["write", "read"]) {
    run(electron, [...args, requirePath(BUILD_PATHS.runtimeTest), directory, executable, mode, packageRoot, JSON.stringify(scripts)], { timeout: WORKER_LAYOUT.compatibilityTimeout });
    await waitForBuildIdle();
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
