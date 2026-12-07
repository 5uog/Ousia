/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RELEASE_API, RELEASE_SOURCE } from "../../../../config/settings/updates/release";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";

export class ReleaseRequestFailure extends ApplicationFailure {
  constructor(status: number, readonly retryAt: number | null) {
    super({ id: "error.updates.check" }, String(status));
  }
}

function retryDeadline(response: Response): number | null {
  if (response.status !== 403 && response.status !== 429) return null;

  const retry = response.headers.get("retry-after");
  const reset = response.headers.get("x-ratelimit-reset");
  const seconds = retry === null ? NaN : Number(retry);
  const date = retry === null || Number.isFinite(seconds) ? NaN : Date.parse(retry);
  const epoch = reset === null ? NaN : Number(reset);
  const now = Date.now();
  const deadlines = [Number.isFinite(seconds) && seconds >= 0 ? now + seconds * 1000 : date, epoch * 1000].filter(Number.isFinite);
  return deadlines.length ? Math.max(now, ...deadlines) : null;
}

export async function listReleases(request: typeof fetch, signal: AbortSignal): Promise<unknown[]> {
  const releases: unknown[] = [];
  let page = 1;

  while (true) {
    const url = new URL(RELEASE_API);
    url.searchParams.set("per_page", String(RELEASE_SOURCE.pageSize));
    url.searchParams.set("page", String(page));
    const response = await request(url, {
      headers: { Accept: "application/vnd.github+json", "X-GitHub-Api-Version": RELEASE_SOURCE.apiVersion },
      redirect: "error",
      signal
    });
    if (!response.ok) throw new ReleaseRequestFailure(response.status, retryDeadline(response));

    const batch: unknown = await response.json();
    if (!Array.isArray(batch)) throw new ApplicationFailure({ id: "error.updates.response" });

    releases.push(...batch);
    if (!response.headers.get("link")?.split(",").some((link) => /;\s*rel="next"/u.test(link))) return releases;
    page += 1;
  }
}
