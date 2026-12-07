/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { cachedAsset, updateCacheDirectory } from "./cache";
import type { ReleaseAsset } from "../../../../config/settings/updates/release";
import type { InstallableUpdate } from "../installation/system";
import type { UpdateInstaller } from "../installation/installer";

type Acquisition = {
  request: typeof fetch;
  root: string;
  version: string;
  assets: readonly ReleaseAsset[];
  installer: Pick<UpdateInstaller, "hasTrustKey" | "verifySignature">;
  signal: AbortSignal;
  progress: (name: string, received: number) => void;
  verifying: () => void;
  failed: (error: unknown) => void
};

export async function acquireReleaseFiles({ request, root, version, assets, installer, signal, progress, verifying, failed }: Acquisition): Promise<InstallableUpdate[]> {
  const directory = updateCacheDirectory(root, version);
  const files: InstallableUpdate[] = [];
  let received = 0;

  for (const asset of assets) {
    signal.throwIfAborted();
    try {
      const path = await cachedAsset(request, asset, directory, signal, (bytes) => progress(asset.name, received + bytes), verifying);
      let signature: string | null = null;
      if (asset.signature && installer.hasTrustKey) {
        const proof = await cachedAsset(request, asset.signature, directory, signal, () => undefined, () => undefined);
        signature = readFileSync(proof, "utf8");
        installer.verifySignature(version, asset, signature);
      }

      signal.throwIfAborted();
      files.push({ path, asset, version, signature });
    } catch (error) {
      if (signal.aborted) throw error;

      // Retain hash-verified bytes when signature verification fails.
      failed(error);
    }
    received += asset.size;
  }
  return files;
}
