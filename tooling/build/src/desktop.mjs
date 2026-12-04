/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS } from "../config/paths.mjs";
import { requirePath } from "../../repository/src/paths.mjs";
import { readJson } from "../../repository/src/manifest.mjs";
import { npmRun } from "../../repository/src/process.mjs";
import { buildWorker } from "./rust.mjs";
import { requireBuildIdle } from "./availability.mjs";

export function prepareDesktop() {
  requireBuildIdle();
  requirePath(BUILD_PATHS.main);
  npmRun("build:verify");
  npmRun("assets:svg");
  npmRun("build:compile");
  buildWorker();

  const files = readJson(BUILD_PATHS.desktopFiles);
  for (const file of [files.main, files.preload, files.splashPreload, files.html, files.splash, files.brand, files.assets]) requirePath(`${BUILD_PATHS.appOutput}/${file}`);
}
