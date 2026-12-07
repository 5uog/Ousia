/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { BUILD_PATHS, WORKER_LAYOUT } from "../../../build/config/paths.mjs";
import { MEASUREMENT_NATIVE_MANIFEST } from "../../config/paths.mjs";
import { run } from "../../src/process.mjs";
import { requirePath } from "../../src/paths.mjs";
import messages from "../../../messages/src/catalog.cjs";

const [language, mode] = process.argv.slice(2);

if (language === "rust") {
  for (const manifest of [BUILD_PATHS.native, MEASUREMENT_NATIVE_MANIFEST]) run(process.env[WORKER_LAYOUT.cargoEnvironment] || WORKER_LAYOUT.cargoCommand, ["fmt", "--all", "--manifest-path", requirePath(manifest), ...(mode === "check" ? ["--", "--check"] : [])]);
} else throw new RangeError(messages.errorText("tooling.invalid", language));
