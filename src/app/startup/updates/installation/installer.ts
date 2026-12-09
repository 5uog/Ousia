/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { constants, copyFileSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, realpathSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { sameLicence } from "../../../../config/app/licensing";
import type { LicenceIdentity } from "../../../../config/app/licensing";
import { DESKTOP_PLATFORMS } from "../../../../config/app/desktop/platform";
import { RELEASE_SOURCE, artifactNames, compareProductVersions, isReleaseVersion, releaseAssetUrl } from "../../../../config/settings/updates/release";
import { MAC_UPDATE } from "../../../../config/settings/updates/platforms/macos";
import { MSI_UPDATE } from "../../../../config/settings/updates/platforms/msi";
import { NSIS_UPDATE } from "../../../../config/settings/updates/platforms/nsis";
import type { Language } from "../../../../config/settings/appearance/appearance";
import type { ReleaseAsset } from "../../../../config/settings/updates/release";
import { SHA256_PATTERN } from "../../../../config/storage/contract";
import { exactRecord, isNonnegativeInteger } from "../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import { flushPath, flushDirectory } from "../../../../storage/entry";
import { verifyDownloadedAsset } from "../acquisition/download";
import { verifyReleaseSignature } from "./authenticity";
import { installedAppImage, installAppImageUpdate } from "./platforms/appimage";
import { installedNsis, nsisLaunchArguments } from "./platforms/nsis";
import { installedMacBundle, installMacUpdate } from "./platforms/macos";
import { installedMsi, msiLaunchArguments } from "./platforms/msi";
import type { MsiInstallation } from "./platforms/msi";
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
  acceptedLicence: () => LicenceIdentity | null;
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
    return platform === DESKTOP_PLATFORMS.linux ? installedAppImage(dependencies.appImage) : null;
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
    if (platform === DESKTOP_PLATFORMS.windows && asset.name.endsWith(NSIS_UPDATE.extension)) return installedNsis(dependencies.executable);
    if (platform === DESKTOP_PLATFORMS.windows && asset.name.endsWith(MSI_UPDATE.extension)) return msiInstallation() !== null;
    if (platform === DESKTOP_PLATFORMS.mac && asset.name.endsWith(MAC_UPDATE.extension)) return macBundle() !== null;
    return asset.name.endsWith(RELEASE_SOURCE.appImageExtension) && appImagePath() !== null;
  }

  function verifySignature(version: string, asset: ReleaseAsset, signature: string) {
    return verifyReleaseSignature(version, asset, signature, publicKey);
  }

  function licenceCompatible(update: InstallableUpdate): boolean {
    if (!update.signature) return false;
    const accepted = dependencies.acceptedLicence();
    return accepted !== null && sameLicence(accepted, verifySignature(update.version, update.asset, update.signature));
  }

  function authenticate(update: InstallableUpdate) {
    if (!publicKey || !update.signature || (compareProductVersions(update.version, current) ?? 0) <= 0 || !artifactNames(platform, arch, update.version).includes(update.asset.name)) unavailable();

    if (!licenceCompatible(update)) throw new ApplicationFailure({ id: "error.updates.licence" });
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
    if (platform === DESKTOP_PLATFORMS.windows && update.asset.name.endsWith(MSI_UPDATE.extension)) {
      const installation = msiInstallation();
      if (!installation || !dependencies.runTool || !dependencies.systemRoot || !dependencies.appRoot || !dependencies.language) unavailable();
      const confirmed = installedMsi(dependencies.executable, dependencies.systemRoot, dependencies.runTool, dependencies.appRoot, dependencies.language());
      if (!confirmed || confirmed.productCode !== installation.productCode || confirmed.context !== installation.context || confirmed.upgradeCode !== installation.upgradeCode) unavailable();
      const { executable, args } = msiLaunchArguments(update, confirmed, dependencies.executable, dependencies.systemRoot, restart, dependencies.appRoot, dependencies.language());
      dependencies.relaunch(executable, args);
      return;
    }
    if (platform === DESKTOP_PLATFORMS.windows) {
      dependencies.relaunch(update.path, nsisLaunchArguments(restart));
      return;
    }

    const destination = appImagePath();
    if (!destination) unavailable();
    installAppImageUpdate(update, destination, authenticate, dependencies.relaunch, restart);
  }

  return {
    hasTrustKey: Boolean(publicKey),
    verifySignature,
    canInstall,
    licenceCompatible,
    reserve,
    restore,
    discard,
    launch,
    cleanReservations,
    artifactNames: (version: string) => artifactNames(platform, arch, version)
  };
}

export type UpdateInstaller = ReturnType<typeof createUpdateInstaller>;
