/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { OUTPUT_ROOT, SOURCE_ROOT } from "../../config/profile.mjs";
import { verifySvgAssets } from "../../src/converter.mjs";

try {
  process.exitCode = verifySvgAssets({ sourceRoot: SOURCE_ROOT, outputRoot: OUTPUT_ROOT }).exitCode;
} catch (error) {
  console.error(error?.stack || error?.message || String(error));
  process.exitCode = 1;
}
