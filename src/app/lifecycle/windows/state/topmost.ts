/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { COMPOSITOR_SETTLE, TOPMOST_CONFIRMATION } from "../../../../config/app/desktop/window";
import { delay } from "../presentation/animation";

type TopmostWindow = {
  isDestroyed(): boolean;
  isVisible(): boolean;
  isMinimized(): boolean;
  setAlwaysOnTop(value: boolean): void;
  isAlwaysOnTop(): boolean
};

export function createWindowTopmost(currentWindow: () => TopmostWindow | null) {
  let latest: symbol | undefined;

  function available(window: TopmostWindow | null): window is TopmostWindow {
    return window !== null && window === currentWindow() && !window.isDestroyed() && window.isVisible() && !window.isMinimized();
  }

  function read() {
    const window = currentWindow();
    return available(window) ? window.isAlwaysOnTop() : null;
  }

  async function apply(value: boolean): Promise<boolean | undefined> {
    const request = Symbol();
    latest = request;

    const window = currentWindow();
    if (!available(window)) return undefined;

    let effective = window.isAlwaysOnTop();

    for (let attempt = 0; attempt < TOPMOST_CONFIRMATION.attempts; attempt += 1) {
      if (latest !== request || !available(window)) return undefined;

      window.setAlwaysOnTop(value);
      const deadline = performance.now() + TOPMOST_CONFIRMATION.timeout;

      do {
        await delay(Math.max(0, Math.min(COMPOSITOR_SETTLE, deadline - performance.now())));
        if (latest !== request || !available(window)) return undefined;

        effective = window.isAlwaysOnTop();
        if (effective === value) return effective;
      } while (performance.now() < deadline);
    }

    return effective;
  }

  return { apply, read };
}
