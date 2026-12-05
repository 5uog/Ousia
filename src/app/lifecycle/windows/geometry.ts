/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { app, screen } from "electron";
import type { BrowserWindow } from "electron";
import { DESKTOP_PLATFORMS, LINUX_DISPLAY } from "../../../config/app/platform";
import { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay } from "../../../config/settings/window-geometry";
import type { DisplayOption } from "../../../config/settings/window-geometry";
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

  const displays = (): DisplayOption[] => screen.getAllDisplays().map(({ id, label, workArea, scaleFactor }) => ({ id, label, workArea, scaleFactor }));

  function initialOptions() {
    const position = positionAvailable && preferences.get("rememberPosition") ? remembered.position : null;
    const preference = preferences.get("display");
    const primary = screen.getPrimaryDisplay();
    const previous = remembered.displayId ?? (position ? screen.getDisplayNearestPoint(position).id : null);
    const display = resolveDisplay(preference, previous, primary, displays());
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
    const preference = preferences.get("display");
    const actualDisplay = screen.getDisplayMatching(bounds).id;
    const primary = screen.getPrimaryDisplay();
    const expected = resolveDisplay(preference, remembered.displayId, primary, displays());
    const missing = typeof preference === "number" && !displays().some(({ id }) => id === preference);
    const matches = positionAvailable && !missing && actualDisplay === expected.id;
    preferences.recordEffective("display", matches ? preference : positionAvailable ? actualDisplay : null, matches ? undefined : positionAvailable ? "error.desktop.apply" : "error.desktop.unsupported");
    if (rememberSize && remembered.size) preferences.recordEffective("defaultSize", fallback);
    else preferences.recordEffective("defaultSize", actualSize, actualSize.width === fallback.width && actualSize.height === fallback.height ? undefined : "error.desktop.apply");
  }

  function save(window: BrowserWindow) {
    if (settings.read(SETTING_KEYS.resetPending) === true) return;

    const { x, y, width, height } = window.getNormalBounds();
    remembered = {
      position: preferences.get("rememberPosition") ? positionAvailable ? { x, y } : remembered.position : null,
      size: preferences.get("rememberSize") ? { width, height } : null,
      displayId: positionAvailable ? screen.getDisplayMatching(window.getBounds()).id : remembered.displayId
    };
    settings.writeTyped(WINDOW_GEOMETRY, remembered);
  }

  return { initialOptions, applied, save, displays };
}
