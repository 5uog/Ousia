/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app } from "electron";
import { DESKTOP_PLATFORMS, LINUX_DISPLAY } from "../../../../config/app/desktop/platform";

export function canPositionWindow() {
  if (process.platform !== DESKTOP_PLATFORMS.linux) return true;

  const platform = app.commandLine.getSwitchValue(LINUX_DISPLAY.platformSwitch);
  return platform === LINUX_DISPLAY.x11 || (platform !== LINUX_DISPLAY.wayland && process.env[LINUX_DISPLAY.sessionVariable] !== LINUX_DISPLAY.wayland && !process.env[LINUX_DISPLAY.waylandVariable]);
}
