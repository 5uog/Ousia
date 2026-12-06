/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { RELEASE_API, RELEASE_SOURCE } from "../../../config/settings/updates/release";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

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
    if (!response.ok) throw new ApplicationFailure({ id: "error.updates.check" }, String(response.status));

    const batch: unknown = await response.json();
    if (!Array.isArray(batch)) throw new ApplicationFailure({ id: "error.updates.response" });

    releases.push(...batch);
    if (!response.headers.get("link")?.split(",").some((link) => /;\s*rel="next"/u.test(link))) return releases;
    page += 1;
  }
}
