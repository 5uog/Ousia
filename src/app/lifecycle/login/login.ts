/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app } from "electron";
import { isAbsolute, win32 } from "node:path";
import { env, platform } from "node:process";
import { existsSync } from "node:fs";
import { DESKTOP_PLATFORMS } from "../../../config/app/desktop/platform";
import { LOGIN_ENTRY } from "../../../config/app/desktop/login";
import { PRODUCT } from "../../../config/app/paths";
import { ApplicationFailure } from "../../../config/shared/messages/failure";
import { createLinuxLogin } from "./linux-login";

export function createLoginRegistration() {
  const windows = platform === DESKTOP_PLATFORMS.windows;
  const mac = platform === DESKTOP_PLATFORMS.mac;
  const linux = platform === DESKTOP_PLATFORMS.linux;

  const image = env[LOGIN_ENTRY.appImageEnvironment];
  const executable = linux && image ? image : app.getPath("exe");
  // Electron accepts quoted Windows paths for both registration and lookup.
  const options = { path: windows ? `"${executable}"` : executable, args: [] as string[] };
  const normalizedExecutable = windows ? win32.normalize(executable).toLowerCase() : null;
  const normalizedName = PRODUCT.appId.toLowerCase();
  const linuxEntry = linux ? createLinuxLogin(app.getPath("home"), env[LOGIN_ENTRY.configEnvironment], executable, env[LOGIN_ENTRY.configDirectoriesEnvironment]) : null;

  function available() {
    const absolute = windows ? win32.isAbsolute(executable) : isAbsolute(executable);
    return app.isPackaged && (windows || mac || linux) && absolute && existsSync(executable) && !/[\r\n]/u.test(executable) && !executable.includes("\0") && (!windows || !executable.includes('"'));
  }

  function read(): boolean | null {
    if (!available()) return null;
    if (linuxEntry) return linuxEntry.read();

    const result = app.getLoginItemSettings(windows ? options : undefined);

    if (windows) {
      return result.launchItems.some((item) => item.name.toLowerCase() === normalizedName && item.scope === "user" && item.enabled && item.args.length === 0 && win32.normalize(item.path).toLowerCase() === normalizedExecutable);
    }

    if (mac && result.status === "requires-approval") return false;
    return result.openAtLogin;
  }

  function write(enabled: boolean): boolean | null {
    if (!available()) throw new ApplicationFailure({ id: "error.desktop.unsupported" });
    if (linuxEntry) return linuxEntry.write(enabled);

    app.setLoginItemSettings(windows ? { ...options, name: PRODUCT.appId, openAtLogin: enabled } : { openAtLogin: enabled });
    return read();
  }

  function reconcile(enabled: boolean) {
    if (!available()) return null;
    if (linuxEntry) return linuxEntry.reconcile(enabled);

    // Native queries return entries for the requested executable only. Do not override OS approval on startup.
    return read();
  }

  return { read, write, available, reconcile };
}
