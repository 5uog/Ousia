/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SBOM } from "../../tooling/automation/build/config/sbom.mjs";
import { readFileSync, rmSync } from "node:fs";
import { distribution } from "../../tooling/automation/build/distribution/distribution.mjs";
import { join } from "node:path";
import { createHash } from "node:crypto";
import { ARTIFACT_DIGEST } from "../../tooling/automation/build/config/release.mjs";
import { MSI_SCRIPT_PATHS } from "../../tooling/automation/build/config/packaging.mjs";
import { CONTAINER_COMPATIBILITY } from "../../tooling/automation/build/config/process.mjs";
import { BUILD_PATHS, WORKER_LAYOUT } from "../../tooling/automation/build/config/paths.mjs";
import { requirePath } from "../../tooling/shared/repository/filesystem/paths.mjs";
import { temporaryDirectory } from "../../tooling/shared/repository/filesystem/temporary.mjs";
import { run } from "../../tooling/shared/repository/execution/process.mjs";

import { waitForBuildIdle } from "../../tooling/automation/build/processes/availability.mjs";
import { electronExecutable } from "../../tooling/automation/build/desktop/electron.mjs";
import { buildCompatibility } from "../../tooling/automation/build/rust.mjs";
import { compatibilityFixture } from "./fixtures/compatibility.fixture.mjs";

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
