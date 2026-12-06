/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { ReleaseCandidate } from "./release";

export type UpdateSnapshot = Readonly<{
  supported: boolean;
  status: "idle" | "checking" | "upToDate" | "available" | "failed";
  candidate: ReleaseCandidate | null;
  lastAttempt: number | null;
  lastSuccess: number | null
}>;

export const INITIAL_UPDATE_SNAPSHOT: UpdateSnapshot = Object.freeze({ supported: false, status: "idle", candidate: null, lastAttempt: null, lastSuccess: null });
