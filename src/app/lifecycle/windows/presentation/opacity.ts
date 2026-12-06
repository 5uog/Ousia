/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, opacityFraction, opacityPercent } from "../../../../config/app/desktop/window";
import { ApplicationFailure } from "../../../../config/shared/messages/failure";
import type { DesktopSettings } from "../../../startup/settings/desktop-settings";

type OpacityWindow = Pick<BrowserWindow, "isDestroyed" | "getOpacity" | "setOpacity">;
type FocusWindow = OpacityWindow & Pick<BrowserWindow, "isFocused" | "isVisible" | "isMinimized">;

export function createWindowOpacity(currentWindow: () => OpacityWindow | null, supported: boolean) {
  function read() {
    const window = currentWindow();
    return window && !window.isDestroyed() ? opacityPercent(window.getOpacity()) : null;
  }

  function apply(value: number) {
    const window = currentWindow();
    if (!window || window.isDestroyed()) return undefined;
    if (!supported && value !== WINDOW_OPACITY_PERCENT.maximum) throw new ApplicationFailure({ id: "error.desktop.unsupported" });

    if (supported && opacityPercent(window.getOpacity()) !== value) window.setOpacity(opacityFraction(value));

    return currentWindow() === window && !window.isDestroyed() ? opacityPercent(window.getOpacity()) : undefined;
  }

  return { apply, read };
}

export function connectWindowOpacity(settings: DesktopSettings, currentWindow: () => FocusWindow | null, supported: boolean) {
  function visibleWindow() {
    const window = currentWindow();
    return window && !window.isDestroyed() && window.isVisible() && !window.isMinimized() ? window : null;
  }

  function activeWindow() {
    const window = visibleWindow();
    return window && (window.isFocused() || settings.get("inactiveOpacity") === FOLLOW_ACTIVE_OPACITY) ? window : null;
  }

  function inactiveWindow() {
    const window = visibleWindow();
    return window && !window.isFocused() ? window : null;
  }

  const active = createWindowOpacity(activeWindow, supported);
  const inactive = createWindowOpacity(inactiveWindow, supported);

  settings.connect("opacity", (value) => {
    const effective = active.apply(value);
    if (effective !== undefined && inactiveWindow() && settings.get("inactiveOpacity") === FOLLOW_ACTIVE_OPACITY) {
      const matches = effective === value;
      settings.recordEffective("inactiveOpacity", matches ? FOLLOW_ACTIVE_OPACITY : effective, matches ? undefined : "error.desktop.apply");
    }

    return effective;
  }, active.read);

  settings.connect("inactiveOpacity", (value) => {
    const target = value === FOLLOW_ACTIVE_OPACITY ? settings.get("opacity") : value;
    const effective = inactive.apply(target);
    if (effective !== undefined && value === FOLLOW_ACTIVE_OPACITY && effective === target) {
      settings.recordEffective("opacity", effective);
      return FOLLOW_ACTIVE_OPACITY;
    }

    return effective;
  }, () => {
    const effective = inactive.read();
    return effective !== null && settings.get("inactiveOpacity") === FOLLOW_ACTIVE_OPACITY && effective === settings.get("opacity") ? FOLLOW_ACTIVE_OPACITY : effective;
  });

  async function reconcile() {
    const window = visibleWindow();
    if (!window) return;

    if (window.isFocused() || settings.get("inactiveOpacity") === FOLLOW_ACTIVE_OPACITY) await settings.applyStored("opacity");
    if (visibleWindow() === window && !window.isFocused()) await settings.applyStored("inactiveOpacity");
  }

  return { reconcile };
}
