/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import "../../../messages/src/cli-language.mjs";

import { existsSync } from "node:fs";
import { BUILD_PATHS } from "../../../build/config/paths.mjs";
import { absolute } from "../../src/paths.mjs";
import { runRepositoryCommand } from "../../src/commands.mjs";
import { pending } from "../../../messages/src/report.mjs";

runRepositoryCommand("format:line-endings");
runRepositoryCommand("format:prettier");
runRepositoryCommand("format:json");
runRepositoryCommand("format:js");
if (existsSync(absolute(BUILD_PATHS.styles))) runRepositoryCommand("format:css");
else pending(BUILD_PATHS.styles);

if (existsSync(absolute(BUILD_PATHS.native))) runRepositoryCommand("format:rust");
else pending(BUILD_PATHS.native);
