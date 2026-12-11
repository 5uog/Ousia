/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { MILLISECONDS_PER_SECOND } from "../../../../config/shared/units";

import { GITHUB_RELEASE_REQUEST, RELEASE_API, RELEASE_SOURCE } from "../../../../config/settings/updates/release";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export class ReleaseRequestFailure extends ApplicationFailure {
  constructor(status: number, readonly retryAt: number | null) {
    super({ id: "error.updates.check" }, String(status));
  }
}

function retryDeadline(response: Response): number | null {
  const contract = GITHUB_RELEASE_REQUEST;
  if (!contract.retryStatuses.some((status) => status === response.status)) return null;

  const retry = response.headers.get(contract.retryAfter);
  const reset = response.headers.get(contract.rateLimitReset);
  const seconds = retry === null ? NaN : Number(retry);
  const date = retry === null || Number.isFinite(seconds) ? NaN : Date.parse(retry);
  const epoch = reset === null ? NaN : Number(reset);
  const now = Date.now();

  const deadlines = [Number.isFinite(seconds) && seconds >= 0 ? now + seconds * MILLISECONDS_PER_SECOND : date, epoch * MILLISECONDS_PER_SECOND].filter(Number.isFinite);

  return deadlines.length ? Math.max(now, ...deadlines) : null;
}

export async function listReleases(request: typeof fetch, signal: AbortSignal): Promise<unknown[]> {
  const releases: unknown[] = [];
  let page: number = RELEASE_SOURCE.initialPage;

  while (true) {
    const url = new URL(RELEASE_API);
    url.searchParams.set(RELEASE_SOURCE.pageSizeParameter, String(RELEASE_SOURCE.pageSize));
    url.searchParams.set(RELEASE_SOURCE.pageParameter, String(page));
    const response = await request(url, { headers: GITHUB_RELEASE_REQUEST.headers, redirect: "error", signal });
    if (!response.ok) throw new ReleaseRequestFailure(response.status, retryDeadline(response));

    const batch: unknown = await response.json();
    if (!Array.isArray(batch)) throw new ApplicationFailure({ id: "error.updates.response" });

    releases.push(...batch);
    if (!response.headers.get(GITHUB_RELEASE_REQUEST.linkHeader)?.split(",").some((link) => GITHUB_RELEASE_REQUEST.nextLink.test(link))) return releases;
    page += 1;
  }
}
