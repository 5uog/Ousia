/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const CLOSE_BEHAVIORS = ["quit", "tray"] as const;
export type CloseBehavior = (typeof CLOSE_BEHAVIORS)[number];
export const DEFAULT_CLOSE_BEHAVIOR: CloseBehavior = "quit";

export function isCloseBehavior(value: unknown): value is CloseBehavior {
  return CLOSE_BEHAVIORS.some((behavior) => behavior === value);
}

export const STARTUP_WINDOW_STATES = ["normal", "maximized", "minimized", "fullscreen"] as const;
export type StartupWindowState = (typeof STARTUP_WINDOW_STATES)[number];
export const DEFAULT_STARTUP_WINDOW_STATE: StartupWindowState = "normal";

export function isStartupWindowState(value: unknown): value is StartupWindowState {
  return STARTUP_WINDOW_STATES.some((state) => state === value);
}

export const TITLE_BAR_STYLES = ["system", "custom"] as const;
export type TitleBarStyle = (typeof TITLE_BAR_STYLES)[number];
export const DEFAULT_TITLE_BAR_STYLE: TitleBarStyle = "system";

export function isTitleBarStyle(value: unknown): value is TitleBarStyle {
  return TITLE_BAR_STYLES.some((style) => style === value);
}
