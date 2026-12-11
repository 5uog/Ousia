/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const WINDOW = Object.freeze({ width: 1480, height: 960, minWidth: 1120, minHeight: 960, backgroundColor: "#0b0e11" });

export const WINDOW_OPACITY = Object.freeze({ transparent: 0, opaque: 1 });
export const WINDOW_OPACITY_PERCENT = Object.freeze({ minimum: 50, maximum: 100 });

export function isWindowOpacityPercent(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= WINDOW_OPACITY_PERCENT.minimum && value <= WINDOW_OPACITY_PERCENT.maximum;
}

export function opacityFraction(percent: number) {
  return percent / WINDOW_OPACITY_PERCENT.maximum;
}

export function opacityPercent(fraction: number) {
  return Math.round(fraction * WINDOW_OPACITY_PERCENT.maximum);
}

export const FOLLOW_ACTIVE_OPACITY = "follow-active" as const;
export type InactiveWindowOpacity = number | typeof FOLLOW_ACTIVE_OPACITY;

export function isInactiveWindowOpacity(value: unknown): value is InactiveWindowOpacity {
  return value === FOLLOW_ACTIVE_OPACITY || isWindowOpacityPercent(value);
}

export const SPLASH = Object.freeze({ size: 300, logoSize: 220, startupDeadline: 30000, fadeIn: 220, fadeOut: 260, mainFadeIn: 220, frameInterval: 16 });

export const COMPOSITOR_SETTLE = SPLASH.frameInterval * 2;
export const WINDOW_RESIZE_CONFIRMATION_TIMEOUT = 1000;
export const STARTUP_DEADLINE = SPLASH.startupDeadline;
export const TOPMOST_CONFIRMATION = Object.freeze({ timeout: 1000, attempts: 2 });

export const TITLE_BAR_OPTIONS = Object.freeze({
  system: { titleBarStyle: "default", titleBarOverlay: false },
  custom: { titleBarStyle: "hidden", titleBarOverlay: true }
} as const);

export const TITLE_BAR_COLORS = Object.freeze({ background: "#00000000", lightSymbol: "#ffffff", darkSymbol: "#000000" });

export const SOUND_AUTOPLAY_POLICY = "no-user-gesture-required" as const;
export const WINDOW_SECURITY = Object.freeze({ contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false });
export const SPLASH_WINDOW = Object.freeze({ frame: false, transparent: true, backgroundColor: "#00000000", hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, focusable: false, alwaysOnTop: true });
