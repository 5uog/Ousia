/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export type UpdateApplyState = Readonly<{
  capability: "none" | "restart";
  phase: "idle" | "reserved" | "applying"
}>;

export const INITIAL_UPDATE_APPLY: UpdateApplyState = Object.freeze({ capability: "none", phase: "idle" });
