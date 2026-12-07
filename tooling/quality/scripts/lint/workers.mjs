/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { BUILD_PATHS, WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { MEASUREMENT_NATIVE_MANIFEST } from "../../../repository/config/paths.mjs";
import { requirePath } from "../../../repository/src/paths.mjs";
import { run } from "../../../repository/src/process.mjs";
import messages from "../../../messages/src/catalog.cjs";

const language = process.argv[2];
if (language === "rust") {
  for (const manifest of [BUILD_PATHS.native, MEASUREMENT_NATIVE_MANIFEST]) run(process.env[WORKER_LAYOUT.cargoEnvironment] || WORKER_LAYOUT.cargoCommand, ["clippy", "--locked", "--workspace", "--all-targets", "--manifest-path", requirePath(manifest), "--", "-D", "warnings"]);
} else throw new RangeError(messages.errorText("tooling.invalid", language));
