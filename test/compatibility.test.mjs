/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { rmSync } from "node:fs";
import { distribution } from "../tooling/build/src/distribution.mjs";
import { join } from "node:path";
import { BUILD_PATHS, WORKER_LAYOUT } from "../tooling/build/config/paths.mjs";
import { requirePath } from "../tooling/repository/src/paths.mjs";
import { temporaryDirectory } from "../tooling/repository/src/temporary.mjs";
import { run } from "../tooling/repository/src/process.mjs";

import { electronExecutable } from "../tooling/build/src/electron.mjs";
import { buildCompatibility } from "../tooling/build/src/rust.mjs";

const executable = buildCompatibility();
run(executable, ["math"]);
const directory = temporaryDirectory("compatibility");
const packageRoot = process.argv.includes("--packaged") ? requirePath(join(distribution().resources, "app.asar")) : "development";
try {
  const electron = electronExecutable();
  for (const mode of ["write", "read"]) run(electron, [requirePath(BUILD_PATHS.runtimeTest), directory, executable, mode, packageRoot], { timeout: WORKER_LAYOUT.compatibilityTimeout });
} finally {
  rmSync(directory, { recursive: true, force: true });
}
