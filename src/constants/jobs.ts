/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const JOB_STATES = ["queued", "running", "cancel_requested", "completed", "failed", "cancelled"] as const;
export const JOB_ARTIFACT = Object.freeze({ schema: 1, kind: "calculation-result" } as const);
