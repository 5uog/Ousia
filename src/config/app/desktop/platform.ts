/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const DESKTOP_PLATFORMS = Object.freeze({ windows: "win32", mac: "darwin", linux: "linux" });
export const MACOS_TRAY_ICON_SIZE = 16;
export const MACOS_QUIT_ACCELERATOR = "Command+Q";

export const LINUX_DISPLAY = Object.freeze({ sessionVariable: "XDG_SESSION_TYPE", waylandVariable: "WAYLAND_DISPLAY", platformSwitch: "ozone-platform", wayland: "wayland", x11: "x11" });
