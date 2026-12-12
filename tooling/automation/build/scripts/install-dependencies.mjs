/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../shared/messages/cli-language.mjs";

import { MANIFEST_PATH } from "../../../shared/repository/config/paths.mjs";
import { npmCommand } from "../../../shared/repository/execution/process.mjs";
import messages from "../../../shared/messages/catalog.cjs";

function npmVersion() {
  try {
    return npmCommand(["--version"], { encoding: "utf8", stdio: "pipe" }).stdout.trim();
  } catch (error) {
    throw new Error(messages.errorText("tooling.dependencies.npm_version_failed", error instanceof Error ? error.message : String(error)), { cause: error });
  }
}

try {
  const { readJson } = await import("../../../shared/repository/metadata/manifest.mjs");
  const { engines } = readJson(MANIFEST_PATH);
  const node = process.versions.node;

  if (node !== engines.node) throw new Error(messages.errorText("tooling.dependencies.node_version_mismatch", engines.node, node));

  const npm = npmVersion();
  if (npm !== engines.npm) throw new Error(messages.errorText("tooling.dependencies.npm_version_mismatch", engines.npm, npm));

  const { requireDependencyIdle } = await import("../processes/availability.mjs");
  requireDependencyIdle();
} catch (error) {
  console.error(messages.errorText("tooling.dependencies.preflight_failed", error instanceof Error ? error.message : String(error)));
  process.exit(1);
}

try {
  npmCommand(["ci", "--include=dev"]);
} catch (error) {
  console.error(messages.errorText("tooling.dependencies.install_failed", error instanceof Error ? error.message : String(error)));
  process.exitCode = 1;
}
