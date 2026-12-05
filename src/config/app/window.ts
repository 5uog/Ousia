/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const WINDOW = Object.freeze({ width: 1480, height: 960, minWidth: 1120, minHeight: 960, backgroundColor: "#0b0e11" });

export const WINDOW_OPACITY = Object.freeze({ transparent: 0, opaque: 1 });

export const SPLASH = Object.freeze({ size: 300, logoSize: 220, startupDeadline: 30000, fadeIn: 220, fadeOut: 260, mainFadeIn: 220, frameInterval: 16 });

export const COMPOSITOR_SETTLE = SPLASH.frameInterval * 2;
export const STARTUP_DEADLINE = SPLASH.startupDeadline;
export const TOPMOST_CONFIRMATION = Object.freeze({ timeout: 1000, attempts: 2 });

export const WINDOW_SECURITY = Object.freeze({ contextIsolation: true, sandbox: true, nodeIntegration: false, webSecurity: true, webviewTag: false });
export const SPLASH_WINDOW = Object.freeze({ frame: false, transparent: true, backgroundColor: "#00000000", hasShadow: false, resizable: false, movable: false, minimizable: false, maximizable: false, fullscreenable: false, focusable: false, alwaysOnTop: true });
