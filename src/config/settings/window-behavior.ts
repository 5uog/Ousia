/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CLOSE_BEHAVIORS = ["quit", "tray"] as const;
export type CloseBehavior = (typeof CLOSE_BEHAVIORS)[number];
export const DEFAULT_CLOSE_BEHAVIOR: CloseBehavior = "quit";

export function isCloseBehavior(value: unknown): value is CloseBehavior {
  return CLOSE_BEHAVIORS.some((behavior) => behavior === value);
}
