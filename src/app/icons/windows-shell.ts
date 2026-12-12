/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { SHA256_DIGEST } from "../../constants/identity";
import { ICO_FORMAT } from "../../constants/ico";
import { POWERSHELL_ENCODED_COMMAND, WINDOWS_SHORTCUT_EXTENSION } from "../../constants/windows-shell";

import { app, shell } from "electron";
import type { BrowserWindow, NativeImage, ShortcutDetails } from "electron";
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { win32 } from "node:path";
import { APP_FILES, PRODUCT } from "../../config/app/paths";
import { WINDOWS_ICO, WINDOWS_POWERSHELL, WINDOWS_SHELL } from "../../config/app/desktop/windows-shell";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { runSystemTool } from "../../runtime/entry";

function windowsIcon(image: NativeImage): string {
  const png = image.resize({ width: WINDOWS_ICO.size, height: WINDOWS_ICO.size, quality: WINDOWS_ICO.resizeQuality }).toPNG();
  const header = Buffer.from(ICO_FORMAT.header);
  header.writeUInt32LE(png.length, ICO_FORMAT.lengthOffset);
  header.writeUInt32LE(header.length, ICO_FORMAT.imageOffset);

  const content = Buffer.concat([header, png]);
  const directory = win32.join(app.getPath("userData"), WINDOWS_SHELL.iconDirectory);
  const path = win32.join(directory, `${createHash(SHA256_DIGEST.algorithm).update(content).digest(SHA256_DIGEST.encoding)}${ICO_FORMAT.extension}`);

  mkdirSync(directory, { recursive: true });
  if (!existsSync(path) || !readFileSync(path).equals(content)) writeFileSync(path, content);

  return path;
}

export function createWindowsShellIdentity(systemRoot: string | undefined) {
  const executable = app.getPath("exe");
  const cwd = win32.dirname(executable);
  const stub = win32.join(win32.dirname(cwd), win32.basename(executable));
  const target = existsSync(stub) ? stub : executable;
  const args = app.isPackaged ? "" : `"${app.getAppPath()}"`;
  const productName = app.isPackaged ? PRODUCT.name : WINDOWS_SHELL.developmentProductName;
  let programs: string | undefined;

  function shortcut(name: string) {
    if (programs === undefined) {
      if (!systemRoot || !win32.isAbsolute(systemRoot)) throw new ApplicationFailure({ id: "error.app.icon.shell" });

      const tool = win32.join(systemRoot, ...WINDOWS_POWERSHELL.path);
      const query = Buffer.from(readFileSync(win32.join(app.getAppPath(), APP_FILES.windowsProgramsScript), POWERSHELL_ENCODED_COMMAND.sourceEncoding).trimEnd(), POWERSHELL_ENCODED_COMMAND.commandEncoding).toString(POWERSHELL_ENCODED_COMMAND.argumentEncoding);
      const directory = runSystemTool(tool, [...WINDOWS_POWERSHELL.arguments, query], "error.app.icon.shell").trim();
      if (!win32.isAbsolute(directory)) throw new ApplicationFailure({ id: "error.app.icon.shell" }, directory);

      programs = directory;
    }

    return win32.join(programs, `${name}${WINDOWS_SHORTCUT_EXTENSION}`);
  }

  function owned(details: ShortcutDetails): boolean {
    if (details.appUserModelId) return details.appUserModelId.toLowerCase() === PRODUCT.appId.toLowerCase();

    return app.isPackaged && [target, executable].some((path) => win32.normalize(path).toLowerCase() === win32.normalize(details.target).toLowerCase());
  }

  function write(path: string, operation: "create" | "update", details: ShortcutDetails) {
    if (!shell.writeShortcutLink(path, operation, details)) throw new ApplicationFailure({ id: "error.app.icon.shell" }, path);
  }

  function repair(path: string, icon: string, development: boolean) {
    if (!existsSync(path)) return;

    const existing = shell.readShortcutLink(path);
    if (!owned(existing)) return;
    const correctedArgs = development && !app.isPackaged && existing.target.toLowerCase() === target.toLowerCase() && !existing.args ? args : existing.args;
    if (existing.icon === icon && existing.iconIndex === WINDOWS_SHELL.iconIndex && correctedArgs === existing.args) return;

    write(path, "update", { target: existing.target, icon, iconIndex: WINDOWS_SHELL.iconIndex, ...(correctedArgs === undefined ? {} : { args: correctedArgs }) });
  }

  return {
    synchronize(window: BrowserWindow, image: NativeImage) {
      const icon = windowsIcon(image);
      window.setAppDetails({ appId: PRODUCT.appId, appIconPath: icon, appIconIndex: WINDOWS_SHELL.iconIndex, relaunchCommand: [`"${executable}"`, args].filter(Boolean).join(" "), relaunchDisplayName: PRODUCT.name });

      repair(shortcut(PRODUCT.name), icon, false);
      repair(shortcut(WINDOWS_SHELL.developmentProductName), icon, true);
    },
    prepare(image: NativeImage) {
      const path = shortcut(productName);
      const existing = existsSync(path) ? shell.readShortcutLink(path) : undefined;
      if (existing && !owned(existing)) throw new ApplicationFailure({ id: "error.app.icon.shell" }, path);

      const icon = windowsIcon(image);
      if (existing?.toastActivatorClsid) app.setToastActivatorCLSID(existing.toastActivatorClsid);

      const details = { target, cwd, args: app.isPackaged ? existing?.args ?? args : args, description: PRODUCT.name, icon, iconIndex: WINDOWS_SHELL.iconIndex, appUserModelId: PRODUCT.appId, toastActivatorClsid: app.toastActivatorCLSID };
      if (existing && Object.entries(details).every(([key, value]) => existing[key as keyof ShortcutDetails] === value)) return;

      if (!existing) mkdirSync(win32.dirname(path), { recursive: true });
      write(path, existing ? "update" : "create", details);
    }
  };
}

export type WindowsShellIdentity = ReturnType<typeof createWindowsShellIdentity>;
