/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { PRODUCT } from "../paths";

export const LOGIN_ENTRY = Object.freeze({
  configEnvironment: "XDG_CONFIG_HOME",
  configDirectoriesEnvironment: "XDG_CONFIG_DIRS",
  defaultSystemConfigDirectory: "/etc/xdg",
  appImageEnvironment: "APPIMAGE",
  defaultConfigDirectory: ".config",
  autostartDirectory: "autostart",
  file: `${PRODUCT.appId}.desktop`,

  group: "[Desktop Entry]",
  type: "Type=Application",
  execPrefix: "Exec=",
  hidden: "Hidden=false",
  disabled: "Hidden=true",
  owner: `X-Ousia-Managed=${PRODUCT.appId}`,

  temporaryPrefix: `${PRODUCT.appId}-`,
  temporaryMode: 0o600
});

export function desktopEntryExec(executable: string): string {
  // The Exec quoting layer precedes the Desktop Entry string escaping layer.
  const quoted = executable.replace(/[%]/gu, "%%").replace(/["`$\\]/gu, "\\$&");
  return `"${quoted.replace(/\\/gu, "\\\\").replace(/\t/gu, "\\t")}"`;
}

export function loginEntry(executable: string, enabled: boolean): string {
  return [LOGIN_ENTRY.group, LOGIN_ENTRY.type, `Name=${PRODUCT.name}`, `${LOGIN_ENTRY.execPrefix}${desktopEntryExec(executable)}`, enabled ? LOGIN_ENTRY.hidden : LOGIN_ENTRY.disabled, LOGIN_ENTRY.owner, ""].join("\n");
}
