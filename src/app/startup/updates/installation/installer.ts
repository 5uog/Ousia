/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { accessSync, chmodSync, constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { PRODUCT } from "../../../../config/app/paths";
import { DESKTOP_PLATFORMS } from "../../../../config/app/desktop/platform";
import { RELEASE_SOURCE, artifactNames, compareProductVersions, isReleaseVersion, releaseAssetUrl } from "../../../../config/settings/updates/release";
import type { Language } from "../../../../config/settings/appearance/appearance";
import type { ReleaseAsset } from "../../../../config/settings/updates/release";
import { SHA256_PATTERN } from "../../../../config/storage/contract";
import { exactRecord, isNonnegativeInteger } from "../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import { flushPath, flushDirectory } from "../../../../storage/entry";
import { verifyDownloadedAsset } from "../acquisition/download";
import { verifyReleaseSignature } from "./authenticity";
import { installedMacBundle, installMacUpdate } from "./platforms/macos";
import { installedMsi, msiLaunchArguments } from "./platforms/msi/msi";
import type { MsiInstallation } from "./platforms/msi/msi";
import type { InstallableUpdate, UpdateSystemTool } from "./system";

export type { InstallableUpdate } from "./system";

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
  runTool?: UpdateSystemTool;
  systemRoot?: string | undefined;
  appRoot?: string;
  language?: () => Language;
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

  let msi: MsiInstallation | null | undefined;

  function msiInstallation(): MsiInstallation | null {
    if (msi === undefined) msi = dependencies.runTool && dependencies.systemRoot && dependencies.appRoot && dependencies.language ? installedMsi(dependencies.executable, dependencies.systemRoot, dependencies.runTool, dependencies.appRoot, dependencies.language()) : null;
    return msi;
  }

  function macBundle(): string | null {
    return dependencies.runTool ? installedMacBundle(dependencies.executable, current, dependencies.runTool) : null;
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
    if (platform === DESKTOP_PLATFORMS.windows && asset.name.endsWith(".msi")) return msiInstallation() !== null;
    if (platform === DESKTOP_PLATFORMS.mac && asset.name.endsWith(".dmg")) return macBundle() !== null;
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

  function cleanReservations(keep?: string) {
    mkdirSync(root, { recursive: true });
    if (!lstatSync(root).isDirectory()) unavailable();
    for (const entry of readdirSync(root, { withFileTypes: true })) {
      if (entry.isDirectory() && entry.name.startsWith(RELEASE_SOURCE.reservationPrefix) && entry.name !== keep) rmSync(join(root, entry.name), { recursive: true, force: true });
    }
  }

  function launch(update: InstallableUpdate, restart = true) {
    authenticate(update);
    if (!canInstall(update.asset)) unavailable();
    if (platform === DESKTOP_PLATFORMS.mac) {
      const bundle = macBundle();
      if (!bundle || !dependencies.runTool) unavailable();
      installMacUpdate(update, bundle, dependencies.runTool, () => authenticate(update), dependencies.relaunch, restart);
      return;
    }
    if (platform === DESKTOP_PLATFORMS.windows && update.asset.name.endsWith(".msi")) {
      const installation = msiInstallation();
      if (!installation || !dependencies.runTool || !dependencies.systemRoot || !dependencies.appRoot || !dependencies.language) unavailable();
      const confirmed = installedMsi(dependencies.executable, dependencies.systemRoot, dependencies.runTool, dependencies.appRoot, dependencies.language());
      if (!confirmed || confirmed.productCode !== installation.productCode || confirmed.context !== installation.context || confirmed.upgradeCode !== installation.upgradeCode) unavailable();
      const { executable, args } = msiLaunchArguments(update, confirmed, dependencies.executable, dependencies.systemRoot, restart, dependencies.appRoot, dependencies.language());
      dependencies.relaunch(executable, args);
      return;
    }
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

  return {
    hasTrustKey: Boolean(publicKey),
    verifySignature,
    canInstall,
    reserve,
    restore,
    discard,
    launch,
    cleanReservations,
    artifactNames: (version: string) => artifactNames(platform, arch, version)
  };
}

export type UpdateInstaller = ReturnType<typeof createUpdateInstaller>;
