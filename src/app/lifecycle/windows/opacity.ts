/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { WINDOW_OPACITY_PERCENT, opacityFraction, opacityPercent } from "../../../config/app/window";
import { ApplicationFailure } from "../../../config/shared/messages/failure";

type OpacityWindow = Pick<BrowserWindow, "isDestroyed" | "getOpacity" | "setOpacity">;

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
