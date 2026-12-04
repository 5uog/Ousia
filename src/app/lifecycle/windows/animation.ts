/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { SPLASH } from "../../../config/app/window";

export function delay(duration: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, duration));
}

export function fade(window: BrowserWindow, from: number, to: number, duration: number): Promise<void> {
  return new Promise((resolve) => {
    const started = Date.now();

    function update() {
      if (window.isDestroyed()) {
        resolve();
        return;
      }

      const progress = Math.min(1, (Date.now() - started) / duration);
      const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      window.setOpacity(from + (to - from) * eased);
      if (progress === 1) resolve();
      else setTimeout(update, SPLASH.frameInterval);
    }

    update();
  });
}
