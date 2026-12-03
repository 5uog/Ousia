/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { BUILD_PATHS, WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run } from "../../../repository/src/process.mjs";
import messages from "../../../messages/index.js";

const language = process.argv[2];
if (language === "rust") {
  run(process.env[WORKER_LAYOUT.cargoEnvironment] || WORKER_LAYOUT.cargoCommand, ["clippy", "--locked", "--workspace", "--all-targets", "--manifest-path", requirePath(BUILD_PATHS.native), "--", "-D", "warnings"]);
} else throw new RangeError(messages.errorText("tooling.invalid", language));
