/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "../config/paths.mjs";
import { requirePath } from "../../../shared/repository/filesystem/paths.mjs";
import { readJson } from "../../../shared/repository/metadata/manifest.mjs";
import { runRepositoryCommand } from "../../../shared/repository/execution/commands.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import { buildWorker } from "../rust.mjs";
import { requireBuildIdle } from "../processes/availability.mjs";

export function prepareDesktop() {
  requireBuildIdle();
  requirePath(BUILD_PATHS.main);
  runRepositoryCommand("build:verify", true);
  runRepositoryCommand("build:compile");

  sectionBoundary();
  buildWorker();

  const files = readJson(BUILD_PATHS.desktopFiles);
  for (const file of [files.main, files.preload, files.splashPreload, files.buildInfo, files.html, files.splash, files.brand, files.assets]) requirePath(`${BUILD_PATHS.appOutput}/${file}`);
}
