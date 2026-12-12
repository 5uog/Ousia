/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { isJobId } from "../../jobs/schemas/validation";

export const JOB_SEARCH_TARGET_PREFIX = "calculation-history-";

export function jobSearchTarget(id: string): string {
  return `${JOB_SEARCH_TARGET_PREFIX}${id}`;
}

export function jobSearchId(target: string): string | null {
  if (!target.startsWith(JOB_SEARCH_TARGET_PREFIX)) return null;

  const id = target.slice(JOB_SEARCH_TARGET_PREFIX.length);
  return isJobId(id) ? id : null;
}
