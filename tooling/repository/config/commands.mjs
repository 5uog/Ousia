/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../src/manifest.mjs";

export const COMMANDS = readJson("tooling/repository/config/commands.json");
export const DISPATCHER = "tooling/repository/scripts/dispatch.mjs";
export const DEPENDENCY_CHECK = "tooling/repository/scripts/check-dependencies.mjs";
export const GATE_RUNNER = "tooling/quality/scripts/run.mjs";
