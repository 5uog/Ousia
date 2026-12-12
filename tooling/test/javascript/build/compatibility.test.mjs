/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SBOM } from "../../../build/config/sbom.mjs";
import { readFileSync, rmSync } from "node:fs";
import { distribution } from "../../../build/src/distribution/distribution.mjs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ARTIFACT_DIGEST } from "../../../build/config/release.mjs";
import { MSI_SCRIPT_PATHS } from "../../../build/config/packaging.mjs";
import { CONTAINER_COMPATIBILITY } from "../../../build/config/process.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { requirePath } from "../../../repository/src/filesystem/paths.mjs";
import { temporaryDirectory } from "../../../repository/src/filesystem/temporary.mjs";
import { run } from "../../../repository/src/execution/process.mjs";

import { waitForBuildIdle } from "../../../build/src/processes/availability.mjs";
import { electronExecutable } from "../../../build/src/desktop/electron.mjs";
import { buildCompatibility } from "../../../build/src/rust.mjs";
import { compatibilityFixture } from "../fixtures/build/compatibility.fixture.mjs";

const executable = buildCompatibility();
run(executable, compatibilityFixture.nativeMathArguments());
const directory = temporaryDirectory(compatibilityFixture.temporaryScope);
const scripts = MSI_SCRIPT_PATHS.map((path) => ({ path, sha256: createHash(ARTIFACT_DIGEST.algorithm).update(readFileSync(requirePath(path))).digest(ARTIFACT_DIGEST.encoding) }));
const packageRoot = process.argv.includes(compatibilityFixture.packagedArgument) ? requirePath(join(distribution().resources, SBOM.archive)) : compatibilityFixture.developmentPackageRoot;
try {
  const electron = electronExecutable();
  const args = process.platform === "linux" && process.env[CONTAINER_COMPATIBILITY.environment] === CONTAINER_COMPATIBILITY.enabled ? [CONTAINER_COMPATIBILITY.sandboxArgument] : compatibilityFixture.nonContainerArguments();

  for (const mode of [compatibilityFixture.writeMode, compatibilityFixture.readMode]) {
    run(electron, [...args, requirePath(BUILD_PATHS.runtimeTest), directory, executable, mode, packageRoot, JSON.stringify(scripts)], { timeout: WORKER_LAYOUT.compatibilityTimeout });
    await waitForBuildIdle();
  }
} finally {
  rmSync(directory, { recursive: true, force: true });
}
