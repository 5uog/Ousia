/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */
import { readJson } from "./manifest.mjs";

export const COMMANDS = readJson("tooling/repository/config/commands.json");
export const DISPATCHER = "tooling/repository/scripts/dispatch.mjs";

export function commandEntrypoints() {
  return [DISPATCHER, ...new Set(Object.values(COMMANDS).flatMap((steps) => steps.filter(([command]) => command === "node").map(([, entry]) => entry)))];
}
