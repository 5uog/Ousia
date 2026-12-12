/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SBOM } from "../config/sbom.mjs";
import { join } from "node:path";
import { WORKER_LAYOUT } from "../config/paths.mjs";
import { BUILD_CONFIG, DISTRIBUTION_PLATFORMS } from "../config/packaging.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { PRODUCT_NAME } from "../../../shared/repository/config/manifest.mjs";
import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import messages from "../../../shared/messages/catalog.cjs";

/** Resolve a native distribution; never silently select a foreign architecture. */
export function distribution(platform = process.platform, arch = process.arch) {
  const spec = DISTRIBUTION_PLATFORMS[platform];
  if (!spec || !Object.hasOwn(spec.rustTargets, arch)) throw new Error(messages.errorText("tooling.build.unsupported_target", platform, arch));

  const manifest = readJson(MANIFEST_PATH);
  const output = BUILD_CONFIG.directories.output;
  const artifactName = BUILD_CONFIG[spec.key].artifactName.replace("${arch}", arch);
  const installers = spec.targets.map(({ extension }) => join(output, artifactName.replace("${version}", manifest.version).replace("${ext}", extension)));
  const suffix = arch === "x64" ? "" : `-${arch}`;
  const directory = join(output, platform === "darwin" ? `mac${suffix}` : `${spec.key}${suffix}-unpacked`);
  const bundle = join(directory, `${PRODUCT_NAME}.app`, "Contents");
  const resources = platform === "darwin" ? join(bundle, "Resources") : join(directory, "resources");
  const executable = platform === "darwin" ? join(bundle, "MacOS", PRODUCT_NAME) : join(directory, platform === "win32" ? `${PRODUCT_NAME}.exe` : BUILD_CONFIG.linux.executableName);
  const targets = spec.targets.map(({ target }) => ({
    target,
    arch: [arch]
  }));
  const configuration = {
    ...BUILD_CONFIG,
    [spec.key]: { ...BUILD_CONFIG[spec.key], target: targets, artifactName }
  };

  return {
    platform,
    arch,
    rustTarget: spec.rustTargets[arch],
    installers,
    sbom: join(output, `${PRODUCT_NAME}-${manifest.version}-${platform}-${arch}${SBOM.suffix}`),
    directory,
    resources,
    worker: join(resources, WORKER_LAYOUT.resourceDirectory, `${WORKER_LAYOUT.executable}${platform === "win32" ? ".exe" : ""}`),
    executable,
    configuration,
    args: [`--${spec.key}`, `--${arch}`, "--publish", "never"]
  };
}

export function releaseTargets() {
  return Object.entries(DISTRIBUTION_PLATFORMS).flatMap(([platform, spec]) => Object.keys(spec.rustTargets).map((arch) => distribution(/** @type {NodeJS.Platform} */ (platform), /** @type {NodeJS.Architecture} */ (arch))));
}
