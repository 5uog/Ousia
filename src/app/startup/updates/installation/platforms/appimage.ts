/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { accessSync, chmodSync, constants, copyFileSync, lstatSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { RELEASE_SOURCE } from "../../../../../config/settings/updates/release";
import { flushPath, flushDirectory } from "../../../../../storage/entry";
import type { InstallableUpdate } from "../system";

export function installedAppImage(path: string | undefined): string | null {
  if (!path) return null;
  try {
    if (!path.endsWith(RELEASE_SOURCE.appImageExtension) || !lstatSync(path).isFile() || realpathSync(path) !== resolve(path)) return null;

    accessSync(dirname(path), constants.W_OK);
    return path;
  } catch {
    return null;
  }
}

export function installAppImageUpdate(update: InstallableUpdate, destination: string, authenticate: (update: InstallableUpdate) => void, relaunch: (path: string) => void, restart: boolean) {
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
    if (restart) relaunch(destination);
  } catch (error) {
    if (replaced) renameSync(previous, destination);
    rmSync(candidate, { recursive: true, force: true });
    throw error;
  }
}
