/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { accessSync, chmodSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { PRODUCT } from "../../../config/app/paths";
import { DESKTOP_PLATFORMS } from "../../../config/app/desktop/platform";
import { RELEASE_SOURCE, artifactNames, compareProductVersions, isReleaseVersion, releaseAssetUrl } from "../../../config/settings/updates/release";
import type { ReleaseAsset } from "../../../config/settings/updates/release";
import { SHA256_PATTERN } from "../../../config/storage/contract";
import { exactRecord, isNonnegativeInteger } from "../../../config/shared/validation";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import { flushPath, flushDirectory } from "../../../storage/entry";
import { verifyDownloadedAsset } from "./download";
import { verifyReleaseSignature } from "./authenticity";

export type InstallableUpdate = Readonly<{
  version: string;
  asset: ReleaseAsset;
  path: string;
  signature: string | null
}>;

export type UpdateReservation = Readonly<{
  version: string;
  name: string;
  size: number;
  digest: string;
  directory: string;
  signature: string
}>;

type Dependencies = {
  platform: string;
  arch: string;
  current: string;
  executable: string;
  appImage: string | undefined;
  root: string;
  publicKey: string;
  relaunch: (path: string, args?: string[]) => void
};

function unavailable(): never {
  throw new ApplicationFailure({ id: "error.updates.apply" });
}

export function createUpdateInstaller(dependencies: Dependencies) {
  const { platform, arch, root, current, publicKey } = dependencies;

  function appImagePath(): string | null {
    if (platform !== DESKTOP_PLATFORMS.linux || !dependencies.appImage) return null;
    try {
      const path = dependencies.appImage;
      if (!path.endsWith(RELEASE_SOURCE.appImageExtension) || !lstatSync(path).isFile() || realpathSync(path) !== resolve(path)) return null;

      accessSync(dirname(path), constants.W_OK);
      return path;
    } catch {
      return null;
    }
  }

  function canInstall(asset: ReleaseAsset): boolean {
    if (platform === DESKTOP_PLATFORMS.windows && asset.name.endsWith(".exe")) {
      try {
        const uninstaller = RELEASE_SOURCE.nsisUninstallerTemplate.replace("${productName}", PRODUCT.name);
        return lstatSync(join(dirname(dependencies.executable), uninstaller)).isFile();
      } catch {
        return false;
      }
    }
    return asset.name.endsWith(RELEASE_SOURCE.appImageExtension) && appImagePath() !== null;
  }

  function verifySignature(version: string, asset: ReleaseAsset, signature: string) {
    verifyReleaseSignature(version, asset, signature, publicKey);
  }

  function authenticate(update: InstallableUpdate) {
    if (!publicKey || !update.signature || (compareProductVersions(update.version, current) ?? 0) <= 0 || !artifactNames(platform, arch, update.version).includes(update.asset.name)) unavailable();

    verifySignature(update.version, update.asset, update.signature);
    verifyDownloadedAsset(update.path, update.asset);
  }

  function reserve(update: InstallableUpdate): UpdateReservation {
    authenticate(update);
    if (!canInstall(update.asset) || update.asset.digest === null || update.signature === null) unavailable();

    mkdirSync(root, { recursive: true });
    const candidate = mkdtempSync(join(root, RELEASE_SOURCE.reservationPrefix));
    try {
      const path = join(candidate, update.asset.name);
      copyFileSync(update.path, path, constants.COPYFILE_EXCL);
      authenticate({ ...update, path });
      flushPath(path);
      flushDirectory(candidate);
      flushDirectory(root);
      return { version: update.version, name: update.asset.name, size: update.asset.size, digest: update.asset.digest, directory: basename(candidate), signature: update.signature };
    } catch (error) {
      rmSync(candidate, { recursive: true, force: true });
      throw error;
    }
  }

  function restore(value: unknown): InstallableUpdate {
    if (!exactRecord(value, ["version", "name", "size", "digest", "directory", "signature"]) || !isReleaseVersion(value.version) || typeof value.name !== "string" || !artifactNames(platform, arch, value.version).includes(value.name) || !isNonnegativeInteger(value.size) || typeof value.digest !== "string" || !SHA256_PATTERN.test(value.digest) || typeof value.directory !== "string" || !value.directory.startsWith(RELEASE_SOURCE.reservationPrefix) || basename(value.directory) !== value.directory || typeof value.signature !== "string" || Buffer.byteLength(value.signature) > RELEASE_SOURCE.signatureMaxBytes) unavailable();

    const folder = join(root, value.directory);
    if (!lstatSync(folder).isDirectory() || realpathSync(folder) !== join(realpathSync(root), value.directory)) unavailable();
    const path = join(folder, value.name);
    const asset = { name: value.name, size: value.size, digest: value.digest, url: releaseAssetUrl(value.version, value.name) };
    const update = { version: value.version, asset, path, signature: value.signature };
    authenticate(update);
    if (!canInstall(asset)) unavailable();
    return update;
  }

  function discard(value: UpdateReservation) {
    if (!value.directory.startsWith(RELEASE_SOURCE.reservationPrefix) || basename(value.directory) !== value.directory) unavailable();
    rmSync(join(root, value.directory), { recursive: true, force: true });
  }

  function launch(update: InstallableUpdate, restart = true) {
    authenticate(update);
    if (!canInstall(update.asset)) unavailable();
    if (platform === DESKTOP_PLATFORMS.windows) {
      dependencies.relaunch(update.path, ["--updated", "/S", ...(restart ? ["--force-run"] : [])]);
      return;
    }

    const destination = appImagePath();
    if (!destination) unavailable();
    const candidate = mkdtempSync(join(dirname(destination), RELEASE_SOURCE.reservationPrefix));
    const previous = join(candidate, `${basename(destination)}${RELEASE_SOURCE.appImageRollbackSuffix}`);
    const staged = join(candidate, `${basename(destination)}${RELEASE_SOURCE.appImageStagingSuffix}`);
    let replaced = false;
    try {
      const mode = lstatSync(destination).mode;
      copyFileSync(destination, previous, constants.COPYFILE_EXCL);
      copyFileSync(update.path, staged, constants.COPYFILE_EXCL);
      chmodSync(staged, mode);
      chmodSync(previous, mode);
      authenticate({ ...update, path: staged });
      flushPath(previous);
      flushPath(staged);
      flushDirectory(candidate);
      renameSync(staged, destination);
      replaced = true;
      flushDirectory(dirname(destination));
      if (restart) dependencies.relaunch(destination);
    } catch (error) {
      if (replaced) renameSync(previous, destination);
      rmSync(candidate, { recursive: true, force: true });
      throw error;
    }
  }

  return { hasTrustKey: Boolean(publicKey), verifySignature, canInstall, reserve, restore, discard, launch };
}

export type UpdateInstaller = ReturnType<typeof createUpdateInstaller>;
