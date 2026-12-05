/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { screen } from "electron";
import type { BrowserWindow } from "electron";
import { canPositionWindow } from "./platform";
import { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay } from "../../../config/settings/window-geometry";
import type { DisplayOption } from "../../../config/settings/window-geometry";
import { SETTING_KEYS } from "../../../config/storage/paths";
import type { Storage } from "../../../storage/entry";
import type { DesktopSettings } from "../../startup/desktop-settings";

export function createWindowGeometry(settings: Storage["settings"], preferences: DesktopSettings) {
  let remembered = settings.readTyped(WINDOW_GEOMETRY);
  const positionAvailable = canPositionWindow();

  const startup = preferences.snapshot();
  const rememberPosition = preferences.get("rememberPosition");
  const rememberSize = preferences.get("rememberSize");
  const fallback = preferences.get("defaultSize");
  const preference = preferences.get("display");
  const displays = (): DisplayOption[] => screen.getAllDisplays().map(({ id, label, workArea, scaleFactor }) => ({ id, label, workArea, scaleFactor }));

  function initialOptions() {
    const position = positionAvailable && rememberPosition ? remembered.position : null;
    const primary = screen.getPrimaryDisplay();
    const previous = remembered.displayId ?? (position ? screen.getDisplayNearestPoint(position).id : null);
    const display = resolveDisplay(preference, previous, primary, displays());
    const dimensions = rememberSize ? remembered.size ?? fallback : fallback;
    const { x, y, ...size } = fitWindowGeometry(display.workArea, dimensions, position);
    return { options: positionAvailable ? { ...size, x, y } : size, display, requestedPosition: position, dimensions };
  }

  function applied(window: BrowserWindow, requested: ReturnType<typeof initialOptions>) {
    const bounds = window.getNormalBounds();
    const { options, display, requestedPosition } = requested;
    const positionMatches = positionAvailable && ("x" in options && bounds.x === options.x && bounds.y === options.y);
    const positionApplied = !rememberPosition || (positionAvailable && (!requestedPosition || positionMatches));
    preferences.recordEffective("rememberPosition", rememberPosition && positionApplied, positionApplied ? undefined : positionAvailable ? "error.desktop.apply" : "error.desktop.unsupported", startup.rememberPosition.record.revision);
    const sizeApplied = !rememberSize || (bounds.width === options.width && bounds.height === options.height);
    preferences.recordEffective("rememberSize", rememberSize && sizeApplied, sizeApplied ? undefined : "error.desktop.apply", startup.rememberSize.record.revision);
    const actualSize = { width: bounds.width, height: bounds.height };
    const actualDisplay = screen.getDisplayMatching(bounds).id;
    const missing = typeof preference === "number" && !displays().some(({ id }) => id === preference);
    const matches = positionAvailable && !missing && actualDisplay === display.id;
    preferences.recordEffective("display", matches ? preference : positionAvailable ? actualDisplay : null, matches ? undefined : positionAvailable ? "error.desktop.apply" : "error.desktop.unsupported", startup.display.record.revision);
    if (rememberSize && remembered.size) preferences.recordEffective("defaultSize", fallback, undefined, startup.defaultSize.record.revision);
    else preferences.recordEffective("defaultSize", actualSize, bounds.width === options.width && bounds.height === options.height ? undefined : "error.desktop.apply", startup.defaultSize.record.revision);
  }

  function save(window: BrowserWindow) {
    if (settings.read(SETTING_KEYS.resetPending) === true) return;

    const { x, y, width, height } = window.getNormalBounds();
    const position = preferences.get("rememberPosition") ? positionAvailable ? { x, y } : remembered.position : null;
    const size = preferences.get("rememberSize") ? { width, height } : null;
    const displayId = positionAvailable ? screen.getDisplayMatching(window.getBounds()).id : remembered.displayId;

    remembered = { position, size, displayId };
    settings.writeTyped(WINDOW_GEOMETRY, remembered);
  }

  return { initialOptions, applied, save, displays };
}
