/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { accessSync, constants, lstatSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { PRODUCT } from "../../../../../config/app/paths";
import { MAC_UPDATE } from "../../../../../config/settings/updates/platforms/macos";
import { RELEASE_SOURCE } from "../../../../../config/settings/updates/release";
import { isRecord } from "../../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../../config/shared/messages/failure";
import { flushDirectory } from "../../../../../storage/entry";
import type { InstallableUpdate, UpdateSystemTool } from "../system";

function bundleInfo(bundle: string, run: UpdateSystemTool) {
  const path = join(bundle, MAC_UPDATE.contents, MAC_UPDATE.metadata);
  if (!lstatSync(bundle).isDirectory() || !lstatSync(path).isFile()) throw new ApplicationFailure({ id: "error.updates.apply" });
  const value: unknown = JSON.parse(run(MAC_UPDATE.plist.command, [...MAC_UPDATE.plist.args, path]));
  if (!isRecord(value) || value.CFBundleIdentifier !== PRODUCT.appId || value.CFBundleExecutable !== PRODUCT.name || typeof value.CFBundleShortVersionString !== "string") throw new ApplicationFailure({ id: "error.updates.apply" });
  const executable = join(bundle, MAC_UPDATE.contents, MAC_UPDATE.executables, PRODUCT.name);
  if (!lstatSync(executable).isFile() || realpathSync(executable) !== executable) throw new ApplicationFailure({ id: "error.updates.apply" });
  accessSync(executable, constants.X_OK);
  return { executable, version: value.CFBundleShortVersionString };
}

export function installedMacBundle(executable: string, current: string, run: UpdateSystemTool): string | null {
  try {
    const path = realpathSync(executable);
    const bundle = dirname(dirname(dirname(path)));
    if (!bundle.endsWith(MAC_UPDATE.bundleExtension) || bundle.includes(MAC_UPDATE.translocation)) return null;
    const info = bundleInfo(bundle, run);
    if (info.executable !== path || info.version !== current) return null;
    accessSync(dirname(bundle), constants.W_OK);
    return bundle;
  } catch {
    return null;
  }
}

export function installMacUpdate(update: InstallableUpdate, bundle: string, run: UpdateSystemTool, authenticate: () => void, relaunch: (path: string) => void, restart: boolean) {
  const directory = mkdtempSync(join(dirname(bundle), RELEASE_SOURCE.reservationPrefix));
  const expanded = join(directory, MAC_UPDATE.expansionDirectory);
  const staged = join(directory, `${PRODUCT.name}${MAC_UPDATE.bundleExtension}`);
  const previous = join(directory, `${basename(bundle)}${RELEASE_SOURCE.appImageRollbackSuffix}`);
  let moved = false;
  let replaced = false;
  try {
    authenticate();

    run(MAC_UPDATE.archive.command, [MAC_UPDATE.archive.expandFull, update.path, expanded]);
    const source = join(expanded, `${PRODUCT.appId}${MAC_UPDATE.extension}`, MAC_UPDATE.archive.payload, `${PRODUCT.name}${MAC_UPDATE.bundleExtension}`);
    if (realpathSync(source) !== source || bundleInfo(source, run).version !== update.version) throw new ApplicationFailure({ id: "error.updates.apply" });
    run(MAC_UPDATE.copy, [source, staged]);

    const info = bundleInfo(staged, run);
    if (info.version !== update.version) throw new ApplicationFailure({ id: "error.updates.apply" });
    run(MAC_UPDATE.signature.command, [...MAC_UPDATE.signature.args, staged]);

    rmSync(expanded, { recursive: true, force: true });
    flushDirectory(directory);

    renameSync(bundle, previous);
    moved = true;
    renameSync(staged, bundle);
    replaced = true;

    flushDirectory(dirname(bundle));
    flushDirectory(directory);
    if (restart) relaunch(join(bundle, MAC_UPDATE.contents, MAC_UPDATE.executables, PRODUCT.name));
  } catch (error) {
    if (replaced) renameSync(bundle, staged);
    if (moved) renameSync(previous, bundle);

    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
