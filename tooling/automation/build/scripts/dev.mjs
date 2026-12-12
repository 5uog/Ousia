/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import { fileURLToPath } from "node:url";
import { DEVELOPMENT_RESTART } from "../config/paths.mjs";
import { waitForBuildIdle } from "../processes/availability.mjs";
import { PROJECT_ROOT } from "../../../shared/repository/config/paths.mjs";
import { run } from "../../../shared/repository/execution/process.mjs";
import { prepareDesktop } from "../desktop/preparation.mjs";
import { developmentElectronCommand, electronExecutable } from "../desktop/electron.mjs";
import { PRODUCT_NAME } from "../../../shared/repository/config/manifest.mjs";
import { sectionBoundary } from "../../../shared/terminal/render.mjs";
import messages from "../../../shared/messages/catalog.cjs";

const { sessionArgument, restartArgument, launchArgument, exitCode } = DEVELOPMENT_RESTART;
const acceptedStatuses = [0, exitCode];

if (process.argv[2] === sessionArgument) {
  if (process.argv[3] === restartArgument) await waitForBuildIdle();

  prepareDesktop();

  const launch = developmentElectronCommand(electronExecutable(), [PROJECT_ROOT, launchArgument]);

  sectionBoundary();
  console.log(messages.logText("tooling.dev.launch", PRODUCT_NAME));
  const result = run(launch.executable, launch.args, { windowsHide: false }, acceptedStatuses);

  process.exitCode = result.status === exitCode ? exitCode : 0;
} else {
  const script = fileURLToPath(import.meta.url);
  let restarting = false;
  for (;;) {
    const result = run(process.execPath, [script, sessionArgument, ...(restarting ? [restartArgument] : [])], { windowsHide: false }, acceptedStatuses);
    if (result.status !== exitCode) break;

    restarting = true;
    sectionBoundary();
    console.log(messages.logText("tooling.dev.rebuild", PRODUCT_NAME));
  }
}
