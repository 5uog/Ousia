/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readJson } from "../metadata/manifest.mjs";

export const COMMANDS_PATH = "tooling/shared/repository/config/data/commands.json";
export const COMMANDS = readJson(COMMANDS_PATH);
export const DISPATCHER = "tooling/shared/repository/scripts/dispatch.mjs";
export const DEPENDENCY_CHECK = "tooling/shared/repository/scripts/check-dependencies.mjs";
export const GATE_RUNNER = "tooling/automation/quality/scripts/run.mjs";
