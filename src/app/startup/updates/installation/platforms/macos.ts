/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { accessSync, constants, lstatSync, mkdirSync, mkdtempSync, realpathSync, renameSync, rmSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { PRODUCT } from "../../../../../config/app/paths";
import { RELEASE_SOURCE } from "../../../../../config/settings/updates/release";
import { isRecord } from "../../../../../config/shared/validation";
import { ApplicationFailure } from "../../../../../config/shared/messages/failure";
import { flushDirectory } from "../../../../../storage/entry";
import type { InstallableUpdate, UpdateSystemTool } from "../system";

function bundleInfo(bundle: string, run: UpdateSystemTool) {
  const path = join(bundle, "Contents", "Info.plist");
  if (!lstatSync(bundle).isDirectory() || !lstatSync(path).isFile()) throw new ApplicationFailure({ id: "error.updates.apply" });
  const value: unknown = JSON.parse(run("/usr/bin/plutil", ["-convert", "json", "-o", "-", path]));
  if (!isRecord(value) || value.CFBundleIdentifier !== PRODUCT.appId || value.CFBundleExecutable !== PRODUCT.name || typeof value.CFBundleShortVersionString !== "string") throw new ApplicationFailure({ id: "error.updates.apply" });
  const executable = join(bundle, "Contents", "MacOS", PRODUCT.name);
  if (!lstatSync(executable).isFile() || realpathSync(executable) !== executable) throw new ApplicationFailure({ id: "error.updates.apply" });
  accessSync(executable, constants.X_OK);
  return { executable, version: value.CFBundleShortVersionString };
}

export function installedMacBundle(executable: string, current: string, run: UpdateSystemTool): string | null {
  try {
    const path = realpathSync(executable);
    const bundle = dirname(dirname(dirname(path)));
    if (!bundle.endsWith(".app") || bundle.includes("/AppTranslocation/")) return null;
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
  const mount = join(directory, "mount");
  const staged = join(directory, `${PRODUCT.name}.app`);
  const previous = join(directory, `${basename(bundle)}${RELEASE_SOURCE.appImageRollbackSuffix}`);
  let mounted = false;
  let moved = false;
  let replaced = false;
  try {
    mkdirSync(mount);
    authenticate();
    run("/usr/bin/hdiutil", ["attach", "-readonly", "-nobrowse", "-noautoopen", "-mountpoint", mount, update.path]);
    mounted = true;
    const source = join(mount, `${PRODUCT.name}.app`);
    if (bundleInfo(source, run).version !== update.version) throw new ApplicationFailure({ id: "error.updates.apply" });
    run("/usr/bin/ditto", [source, staged]);
    const info = bundleInfo(staged, run);
    if (info.version !== update.version) throw new ApplicationFailure({ id: "error.updates.apply" });
    run("/usr/bin/codesign", ["--verify", "--deep", "--strict", staged]);
    run("/usr/bin/hdiutil", ["detach", mount]);
    mounted = false;
    flushDirectory(directory);
    renameSync(bundle, previous);
    moved = true;
    renameSync(staged, bundle);
    replaced = true;
    flushDirectory(dirname(bundle));
    flushDirectory(directory);
    if (restart) relaunch(join(bundle, "Contents", "MacOS", PRODUCT.name));
  } catch (error) {
    if (replaced) renameSync(bundle, staged);
    if (moved) renameSync(previous, bundle);
    if (mounted) {
      run("/usr/bin/hdiutil", ["detach", mount]);
    }
    rmSync(directory, { recursive: true, force: true });
    throw error;
  }
}
