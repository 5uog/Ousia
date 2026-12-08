/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { rename, rm } from "node:fs/promises";
import { lstatSync, mkdirSync, readdirSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { UPDATE_DOWNLOAD_PREFIX, UPDATE_DOWNLOAD_DIRECTORY_PATTERN, artifactNames, compareProductVersions, isReleaseVersion, legacyArtifact } from "../../../../config/settings/updates/release";
import type { ReleaseFile } from "../../../../config/settings/updates/release";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import { downloadAsset, verifyDownloadedAsset } from "./download";

// Only the application-owned cache contains these version directories.
export function updateCacheDirectory(root: string, version: string): string {
  if (!isReleaseVersion(version)) throw new ApplicationFailure({ id: "error.updates.download.integrity" });

  const directory = join(root, version);
  mkdirSync(directory, { recursive: true });

  if (!lstatSync(root).isDirectory() || !lstatSync(directory).isDirectory()) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
  return directory;
}

export async function cachedAsset(request: typeof fetch, asset: ReleaseFile, directory: string, signal: AbortSignal, progress: (received: number) => void, verifying: () => void): Promise<string> {
  if (basename(asset.name) !== asset.name || !asset.digest) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
  signal.throwIfAborted();

  const destination = join(directory, asset.name);
  try {
    if (!lstatSync(destination).isFile()) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
    verifyDownloadedAsset(destination, asset);

    progress(asset.size);
    return destination;
  } catch {
    rmSync(destination, { force: true });
  }

  const temporary = await downloadAsset(request, asset, directory, signal, progress, verifying);
  try {
    signal.throwIfAborted();
    await rename(temporary, destination);
    return destination;
  } finally {
    await rm(dirname(temporary), { recursive: true, force: true });
  }
}

export function pruneUpdateCache(root: string, current: string, keep?: string | null) {
  mkdirSync(root, { recursive: true });
  if (!lstatSync(root).isDirectory()) throw new ApplicationFailure({ id: "error.updates.download.integrity" });
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !isReleaseVersion(entry.name)) continue;
    const directory = join(root, entry.name);
    if ((compareProductVersions(entry.name, current) ?? 0) <= 0 || (keep !== undefined && entry.name !== keep)) rmSync(directory, { recursive: true, force: true });
    else for (const child of readdirSync(directory, { withFileTypes: true })) {
      if (child.isDirectory() && child.name.startsWith(UPDATE_DOWNLOAD_PREFIX)) rmSync(join(directory, child.name), { recursive: true, force: true });
    }
  }
}

// Migrate only the exact single-file directories created by the former downloader.
export function removeLegacyDownloads(root: string, platform: string, arch: string) {
  for (const entry of readdirSync(root, { withFileTypes: true })) {
    if (!entry.isDirectory() || !UPDATE_DOWNLOAD_DIRECTORY_PATTERN.test(entry.name)) continue;
    const directory = join(root, entry.name);
    const files = readdirSync(directory, { withFileTypes: true });
    if (files.length !== 1 || !files[0]?.isFile()) continue;

    const artifact = legacyArtifact(files[0].name);
    if (artifact && artifactNames(platform, arch, artifact.version).includes(artifact.name)) rmSync(directory, { recursive: true, force: true });
  }
}
