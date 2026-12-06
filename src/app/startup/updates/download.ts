/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { createHash } from "node:crypto";
import { mkdir, mkdtemp, open, rename, rm } from "node:fs/promises";
import { join } from "node:path";
import { RELEASE_SOURCE } from "../../../config/settings/updates/release";
import type { ReleaseAsset } from "../../../config/settings/updates/release";
import { PRODUCT } from "../../../config/app/paths";
import { STORAGE_DIGEST } from "../../../config/storage/contract";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import { checkCapacity, hashFile } from "../../../storage/files/filesystem";

const REDIRECT_STATUSES = [301, 302, 303, 307, 308] as const;

async function getAsset(request: typeof fetch, asset: ReleaseAsset, signal: AbortSignal): Promise<Response> {
  let url = new URL(asset.url);
  for (let redirects = 0; redirects <= RELEASE_SOURCE.redirectLimit; redirects += 1) {
    if (url.username || url.password || (url.origin !== RELEASE_SOURCE.webOrigin && !RELEASE_SOURCE.assetOrigins.includes(url.origin))) throw new ApplicationFailure({ id: "error.updates.download.redirect" });

    const response = await request(url, { signal, redirect: "manual" });
    if (REDIRECT_STATUSES.some((status) => status === response.status)) {
      const location = response.headers.get("location");
      await response.body?.cancel();
      if (!location) throw new ApplicationFailure({ id: "error.updates.download.redirect" });
      url = new URL(location, url);
      continue;
    }
    if (!response.ok || !response.body) {
      await response.body?.cancel();
      throw new ApplicationFailure({ id: "error.updates.download" }, String(response.status));
    }
    return response;
  }
  throw new ApplicationFailure({ id: "error.updates.download.redirect" });
}

export async function downloadAsset(request: typeof fetch, asset: ReleaseAsset, root: string, signal: AbortSignal, progress: (received: number) => void, verifying: () => void): Promise<string> {
  if (!asset.digest) throw new ApplicationFailure({ id: "error.updates.download.digest" });
  signal.throwIfAborted();
  await mkdir(root, { recursive: true });
  checkCapacity(root, BigInt(asset.size));

  const directory = await mkdtemp(join(root, `${PRODUCT.name}-update-`));
  const destination = join(directory, asset.name);
  const partial = `${destination}${RELEASE_SOURCE.partialSuffix}`;
  const inactivity = new AbortController();
  const combined = AbortSignal.any([signal, inactivity.signal]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  const resetTimeout = () => {
    clearTimeout(timer);
    timer = setTimeout(() => inactivity.abort(), RELEASE_SOURCE.timeoutMs);
  };

  try {
    resetTimeout();
    const response = await getAsset(request, asset, combined);
    const reader = response.body!.getReader();
    try {
      const output = await open(partial, "wx");
      let received = 0;
      const hash = createHash(STORAGE_DIGEST.algorithm);
      try {
        while (true) {
          const chunk = await reader.read();
          if (chunk.done) break;

          resetTimeout();
          received += chunk.value.byteLength;
          if (received > asset.size) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
          hash.update(chunk.value);
          await output.writeFile(chunk.value);
          progress(received);
        }
        combined.throwIfAborted();
        clearTimeout(timer);
        verifying();
        if (received !== asset.size || hash.digest(STORAGE_DIGEST.encoding) !== asset.digest) throw new ApplicationFailure({ id: "error.updates.download.integrity" });

        await output.sync();
      } finally {
        await output.close();
      }
    } finally {
      try {
        await reader.cancel().catch(() => undefined);
      } finally {
        reader.releaseLock();
      }
    }
    combined.throwIfAborted();
    const actual = hashFile(partial);
    if (actual.sha256 !== asset.digest || actual.size !== asset.size) throw new ApplicationFailure({ id: "error.updates.download.integrity" });

    await rename(partial, destination);
    combined.throwIfAborted();
    return destination;
  } catch (error) {
    await rm(directory, { recursive: true, force: true });
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

export function verifyDownloadedAsset(path: string, asset: ReleaseAsset): void {
  const actual = hashFile(path);
  if (actual.size !== asset.size || actual.sha256 !== asset.digest) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
}
