/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { screen } from "electron";
import type { BrowserWindow } from "electron";
import { WINDOW_RESIZE_CONFIRMATION_TIMEOUT } from "../../../../config/app/desktop/window";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import { applyStartupWindowState, windowState } from "./startup-state";
import { canPositionWindow } from "./platform";
import { WINDOW_GEOMETRY, fitWindowGeometry, resolveDisplay, sameWindowGeometry } from "../../../../config/settings/desktop/window-geometry";
import type { DisplayOption, WindowRectangle, WindowSize } from "../../../../config/settings/desktop/window-geometry";
import { SETTING_KEYS } from "../../../../config/storage/paths";
import type { Storage } from "../../../../storage/entry";
import type { DesktopSettings } from "../../../startup/settings/desktop-settings";

export function createWindowGeometry(settings: Storage["settings"], preferences: DesktopSettings) {
  let remembered = settings.readTyped(WINDOW_GEOMETRY);
  const positionAvailable = canPositionWindow();

  const displays = (): DisplayOption[] => screen.getAllDisplays().map(({ id, label, workArea, scaleFactor }) => ({ id, label, workArea, scaleFactor }));

  function initialOptions() {
    const startup = preferences.snapshot();
    const rememberPosition = preferences.get("rememberPosition");
    const rememberSize = preferences.get("rememberSize");
    const fallback = preferences.get("defaultSize");
    const preference = preferences.get("display");

    const position = positionAvailable && rememberPosition ? remembered.position : null;
    const primary = screen.getPrimaryDisplay();
    const previous = remembered.displayId ?? (position ? screen.getDisplayNearestPoint(position).id : null);
    const display = resolveDisplay(preference, previous, primary, displays());

    const dimensions = rememberSize ? remembered.size ?? fallback : fallback;
    const { x, y, ...size } = fitWindowGeometry(display.workArea, dimensions, position);
    return { options: positionAvailable ? { ...size, x, y } : size, display, requestedPosition: position, startup, rememberPosition, rememberSize, preference, usedRememberedSize: rememberSize && remembered.size !== null };
  }

  function applied(window: BrowserWindow, requested: ReturnType<typeof initialOptions>) {
    const bounds = window.getNormalBounds();
    const { options, display, requestedPosition, startup, rememberPosition, rememberSize, preference } = requested;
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

    preferences.recordEffective("defaultSize", actualSize, bounds.width === options.width && bounds.height === options.height ? undefined : "error.desktop.apply", startup.defaultSize.record.revision);
  }

  function fittedBounds(bounds: WindowRectangle, size: WindowSize) {
    return fitWindowGeometry(screen.getDisplayMatching(bounds).workArea, size, bounds);
  }

  function setFittedBounds(window: BrowserWindow, bounds: WindowRectangle, target: ReturnType<typeof fittedBounds>) {
    const { x, y, width, height, minWidth, minHeight } = target;

    const [currentMinWidth, currentMinHeight] = window.getMinimumSize();
    const minimumChanged = currentMinWidth !== minWidth || currentMinHeight !== minHeight;
    if (minimumChanged) window.setMinimumSize(minWidth, minHeight);

    const current = minimumChanged ? window.getNormalBounds() : bounds;
    const sizeChanged = current.width !== width || current.height !== height;
    if (positionAvailable) {
      if (sizeChanged || current.x !== x || current.y !== y) window.setBounds({ x, y, width, height });
    } else if (sizeChanged) window.setSize(width, height);
  }

  function recover(window: BrowserWindow) {
    if (window.isDestroyed() || windowState(window) !== "normal") return;

    const bounds = window.getNormalBounds();
    setFittedBounds(window, bounds, fittedBounds(bounds, bounds));
  }

  async function resize(window: BrowserWindow, size: WindowSize): Promise<WindowSize> {
    // Leaving fullscreen can restore a previously maximized window.
    const visited = new Set<ReturnType<typeof windowState>>();
    while (!window.isDestroyed()) {
      const state = windowState(window);
      if (state === "normal") break;
      if (visited.has(state)) throw new ApplicationFailure({ id: "error.desktop.apply" });

      visited.add(state);
      await applyStartupWindowState(window, "normal");
    }

    if (window.isDestroyed()) throw new ApplicationFailure({ id: "error.desktop.apply" });

    const bounds = window.getNormalBounds();
    const actual = await confirmResize(window, bounds, fittedBounds(bounds, size));
    if (window.isDestroyed()) throw new ApplicationFailure({ id: "error.desktop.apply" });

    save(window);
    return { width: actual.width, height: actual.height };
  }

  function confirmResize(window: BrowserWindow, bounds: WindowRectangle, target: ReturnType<typeof fittedBounds>): Promise<WindowSize> {
    return new Promise((resolve, reject) => {
      let settled = false;
      let issued = false;

      function cleanup() {
        settled = true;
        clearTimeout(timer);
        window.removeListener("resize", observe);
        window.removeListener("closed", closed);
      }

      function fail(error: unknown) {
        if (settled) return;
        cleanup();
        reject(error);
      }

      function closed() {
        fail(new ApplicationFailure({ id: "error.desktop.apply" }));
      }

      function complete(actual: WindowSize) {
        cleanup();
        resolve(actual);
      }

      function readActual(expired: boolean) {
        if (settled || !issued) return;
        try {
          if (window.isDestroyed()) {
            closed();
            return;
          }

          const actual = window.getNormalBounds();
          if (expired || (actual.width === target.width && actual.height === target.height)) complete(actual);
        } catch (error) {
          fail(error);
        }
      }

      function observe() {
        readActual(false);
      }

      const timer = setTimeout(() => readActual(true), WINDOW_RESIZE_CONFIRMATION_TIMEOUT);
      window.on("resize", observe);
      window.once("closed", closed);

      try {
        setFittedBounds(window, bounds, target);
        issued = true;
        observe();
      } catch (error) {
        fail(error);
      }
    });
  }

  function save(window: BrowserWindow) {
    if (settings.read(SETTING_KEYS.resetPending) === true) return;

    const { x, y, width, height } = window.getNormalBounds();
    const position = preferences.get("rememberPosition") ? positionAvailable ? { x, y } : remembered.position : null;
    const size = preferences.get("rememberSize") ? { width, height } : null;
    const displayId = positionAvailable ? screen.getDisplayMatching(window.getBounds()).id : remembered.displayId;

    const next = { position, size, displayId };
    if (!sameWindowGeometry(settings.readTyped(WINDOW_GEOMETRY), next)) settings.writeTyped(WINDOW_GEOMETRY, next);
    remembered = next;
  }

  return { initialOptions, applied, resize, recover, save, displays };
}
