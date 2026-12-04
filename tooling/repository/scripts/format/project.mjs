/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { existsSync } from "node:fs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { absolute } from "../../src/paths.mjs";
import { npmRun } from "../../src/process.mjs";
import { pending } from "../../../messages/src/report.mjs";

npmRun("format:line-endings");
npmRun("format:prettier");
npmRun("format:json");
npmRun("format:js");
if (existsSync(absolute(BUILD_PATHS.styles))) npmRun("format:css");
else pending(BUILD_PATHS.styles);

if (existsSync(absolute(BUILD_PATHS.native))) npmRun("format:rust");
else pending(BUILD_PATHS.native);
