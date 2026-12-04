/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";

import { requireDependencyIdle } from "../src/availability.mjs";
import { PRODUCT_NAME, readJson } from "../../repository/src/manifest.mjs";
import { MANIFEST_PATH } from "../../repository/config/paths.mjs";
import { npmCommand } from "../../repository/src/process.mjs";
import messages from "../../messages/src/catalog.cjs";

requireDependencyIdle();
try {
  const { engines } = readJson(MANIFEST_PATH);
  const npm = npmCommand(["--version"], { encoding: "utf8", stdio: "pipe" }).stdout.trim();
  if (process.versions.node !== engines.node || npm !== engines.npm) throw new Error(messages.errorText("tooling.requirement", `Node ${engines.node} / npm ${engines.npm}`));

  npmCommand(["ci", "--include=dev"]);
} catch (error) {
  console.error(messages.errorText("tooling.dependencies.install_failed", PRODUCT_NAME, error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
