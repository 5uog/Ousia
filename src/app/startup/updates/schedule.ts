/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { UPDATE_BACKOFF_MS } from "../../../config/settings/updates/preferences";
import { ReleaseRequestFailure } from "./acquisition/github";

export function createUpdateSchedule(eligible: () => boolean, interval: () => number | null, check: () => Promise<void>) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let retryAt = 0;
  let attemptedAt: number | null = null;
  let attemptedWallTime: number | null = null;

  function cancel() {
    clearTimeout(timer);
    timer = undefined;
  }

  function schedule() {
    cancel();
    if (!eligible()) return;

    const period = interval();
    if (attemptedAt !== null && period === null) return;

    const elapsed = attemptedAt === null ? 0 : Math.max(performance.now() - attemptedAt, attemptedWallTime === null ? 0 : Date.now() - attemptedWallTime);
    const remaining = attemptedAt === null ? 0 : Math.max(0, (period ?? 0) - elapsed);
    const delay = Math.max(remaining, retryAt - performance.now());

    if (delay <= 0) void check();
    else timer = setTimeout(schedule, Math.min(delay, UPDATE_BACKOFF_MS));
  }

  return {
    blocked: () => performance.now() < retryAt,
    begin() {
      cancel();
      attemptedAt = performance.now();
      attemptedWallTime = Date.now();
    },
    succeeded() {
      retryAt = 0;
    },
    failed(error: unknown) {
      retryAt = performance.now() + Math.max(UPDATE_BACKOFF_MS, error instanceof ReleaseRequestFailure && error.retryAt !== null ? error.retryAt - Date.now() : 0);
    },
    reset() {
      attemptedAt = null;
    },
    cancel,
    schedule
  };
}
