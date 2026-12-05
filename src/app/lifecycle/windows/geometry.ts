/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, screen } from "electron";
import type { BrowserWindow } from "electron";
import { DESKTOP_PLATFORMS, LINUX_DISPLAY } from "../../../config/app/platform";
import { WINDOW_GEOMETRY, fitWindowGeometry } from "../../../config/settings/window-geometry";
import { SETTING_KEYS } from "../../../config/storage/paths";
import type { Settings } from "../../../storage/settings/values";
import type { DesktopSettings } from "../../startup/desktop-settings";

function canPosition() {
  if (process.platform !== DESKTOP_PLATFORMS.linux) return true;

  const platform = app.commandLine.getSwitchValue(LINUX_DISPLAY.platformSwitch);
  return platform === LINUX_DISPLAY.x11 || (platform !== LINUX_DISPLAY.wayland && process.env[LINUX_DISPLAY.sessionVariable] !== LINUX_DISPLAY.wayland && !process.env[LINUX_DISPLAY.waylandVariable]);
}

export function createWindowGeometry(settings: Settings, preferences: DesktopSettings) {
  let remembered = settings.readTyped(WINDOW_GEOMETRY);
  const positionAvailable = canPosition();

  function initialOptions() {
    const position = positionAvailable && preferences.get("rememberPosition") ? remembered.position : null;
    const display = position ? screen.getDisplayNearestPoint(position) : screen.getPrimaryDisplay();
    const fallback = preferences.get("defaultSize");
    const dimensions = preferences.get("rememberSize") ? remembered.size ?? fallback : fallback;
    const { x, y, ...size } = fitWindowGeometry(display.workArea, dimensions, position);
    return positionAvailable ? { ...size, x, y } : size;
  }

  function applied(window: BrowserWindow, requested: ReturnType<typeof initialOptions>) {
    const remember = preferences.get("rememberPosition");
    const bounds = window.getNormalBounds();
    const effective = !remember || (positionAvailable && (!("x" in requested) || (bounds.x === requested.x && bounds.y === requested.y)));
    preferences.recordEffective("rememberPosition", remember && effective, effective ? undefined : positionAvailable ? "error.desktop.apply" : "error.desktop.unsupported");
    const rememberSize = preferences.get("rememberSize");
    const sizeApplied = !rememberSize || (bounds.width === requested.width && bounds.height === requested.height);
    preferences.recordEffective("rememberSize", rememberSize && sizeApplied, sizeApplied ? undefined : "error.desktop.apply");
    const fallback = preferences.get("defaultSize");
    const actualSize = { width: bounds.width, height: bounds.height };
    if (rememberSize && remembered.size) preferences.recordEffective("defaultSize", fallback);
    else preferences.recordEffective("defaultSize", actualSize, actualSize.width === fallback.width && actualSize.height === fallback.height ? undefined : "error.desktop.apply");
  }

  function save(window: BrowserWindow) {
    if (settings.read(SETTING_KEYS.resetPending) === true) return;

    const { x, y, width, height } = window.getNormalBounds();
    remembered = {
      position: preferences.get("rememberPosition") ? positionAvailable ? { x, y } : remembered.position : null,
      size: preferences.get("rememberSize") ? { width, height } : null
    };
    settings.writeTyped(WINDOW_GEOMETRY, remembered);
  }

  return { initialOptions, applied, save };
}
