/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { CAPTURE } from "../config/contract.mjs";
import messages from "../../messages/src/catalog.cjs";

if (process.versions.electron) {
  const { record } = await import("../src/record.mjs");
  void record(process.env[CAPTURE.environment], process.env[CAPTURE.executionEnvironment]).catch(async (error) => {
    console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
    const { app } = await import("electron");
    app.exit(1);
  });
} else {
  try {
    const { launch } = await import("../src/launch.mjs");
    process.exitCode = await launch(process.argv.slice(2));
  } catch (error) {
    console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
    if (error instanceof Error && error.cause) console.error(error.cause);
    process.exitCode = 1;
  }
}
