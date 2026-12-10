/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const LOG_LIMIT = 500;
export const DIAGNOSTIC_LIMIT = 65536;
export const DIAGNOSTIC_DIGEST = "sha256";
export const DIAGNOSTIC_DIGEST_ENCODING = "hex";
export const LEVELS = ["info", "warning", "error"] as const;

export type Level = (typeof LEVELS)[number];

export const LOG_LEVEL_LABELS = { info: "ui.level.info", warning: "ui.level.warning", error: "ui.level.error" } as const;

export function highestLevel(left: Level, right: Level): Level {
  return LEVELS.indexOf(left) >= LEVELS.indexOf(right) ? left : right;
}

export const DEFAULT_LOG_LEVEL: Level = "info";
