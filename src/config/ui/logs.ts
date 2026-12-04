/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Level } from "../event-stream/logging";

export const BADGE_LIMIT = 99;
export const SCROLL_TAIL_TOLERANCE = 2;

export const LOG_LEVEL_CLASS: Readonly<Record<Level, string>> = Object.freeze({ info: "info", warning: "warn", error: "error" });
