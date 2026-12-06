/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { SPLASH } from "../../../../config/app/desktop/window";

export function delay(duration: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, duration));
}

export function fade(window: BrowserWindow, from: number, to: number, duration: number, relevant: () => boolean = () => true): Promise<boolean> {
  return new Promise((resolve, reject) => {
    const started = Date.now();

    function update() {
      if (window.isDestroyed() || !relevant()) {
        resolve(false);
        return;
      }

      const progress = duration <= 0 ? 1 : Math.min(1, (Date.now() - started) / duration);
      const eased = progress < 0.5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      try {
        window.setOpacity(from + (to - from) * eased);
      } catch (error) {
        reject(error);
        return;
      }
      if (progress === 1) resolve(true);
      else setTimeout(update, SPLASH.frameInterval);
    }

    update();
  });
}
