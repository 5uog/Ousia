/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../messages/src/cli-language.mjs";
import { absolute } from "../../repository/src/paths.mjs";
import { CAPTURE } from "../config/contract.mjs";
import { cleanWorkspace } from "../src/workspace.mjs";
import messages from "../../messages/src/catalog.cjs";

try {
  const root = absolute(CAPTURE.directory);
  await cleanWorkspace(root);
  console.log(messages.logText("tooling.render_measure.cleaned", root));
} catch (error) {
  console.error(messages.errorText("tooling.render_measure.unavailable", error instanceof Error ? error.stack : error));
  process.exitCode = 1;
}
