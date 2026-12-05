/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app } from "electron";
import { isAbsolute, resolve } from "node:path";
import { existsSync } from "node:fs";
import { DESKTOP_PLATFORMS } from "../../config/app/platform";
import { LOGIN_ENTRY } from "../../config/app/login";
import { PRODUCT } from "../../config/app/paths";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import { createLinuxLogin } from "./linux-login";

export function createLoginRegistration() {
  const windows = process.platform === DESKTOP_PLATFORMS.windows;
  const mac = process.platform === DESKTOP_PLATFORMS.mac;
  const linux = process.platform === DESKTOP_PLATFORMS.linux;
  const image = process.env[LOGIN_ENTRY.appImageEnvironment];
  const executable = linux && image ? image : app.getPath("exe");
  const options = { path: executable, args: [] as string[] };
  const linuxEntry = linux ? createLinuxLogin(app.getPath("home"), process.env[LOGIN_ENTRY.configEnvironment], executable, process.env[LOGIN_ENTRY.configDirectoriesEnvironment]) : null;

  function available() {
    return app.isPackaged && (windows || mac || linux) && isAbsolute(executable) && existsSync(executable) && !/[\r\n]/u.test(executable) && !executable.includes("\0");
  }

  function read(): boolean | null {
    if (!available()) return null;
    if (linuxEntry) return linuxEntry.read();

    const result = app.getLoginItemSettings(windows ? options : undefined);
    if (windows) return result.openAtLogin && result.executableWillLaunchAtLogin && result.launchItems.some((item) => item.name === PRODUCT.appId && item.scope === "user" && item.enabled && item.args.length === 0);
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
    if (windows && enabled && read() !== true) {
      const owned = app.getLoginItemSettings(options).launchItems.find((item) => item.name === PRODUCT.appId && item.scope === "user" && item.enabled && item.args.length === 0);
      if (owned && resolve(owned.path).toLowerCase() !== resolve(executable).toLowerCase()) return write(true);
    }

    return read();
  }

  return { read, write, available, reconcile };
}
