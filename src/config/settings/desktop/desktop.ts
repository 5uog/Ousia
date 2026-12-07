/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEFAULT_PAGE, isNavigationDestination } from "../../ui/navigation/navigation-pages";
import type { NavigationDestination } from "../../ui/navigation/navigation-pages";
import { DEFAULT_CLOSE_BEHAVIOR, DEFAULT_STARTUP_WINDOW_STATE, DEFAULT_TITLE_BAR_STYLE, isCloseBehavior, isStartupWindowState, isTitleBarStyle } from "./window-behavior";
import type { CloseBehavior, StartupWindowState, TitleBarStyle } from "./window-behavior";
import { DEFAULT_DISPLAY, isDisplayPreference, DEFAULT_WINDOW_SIZE, isDefaultWindowSize, isWindowSize } from "./window-geometry";
import type { DisplayPreference, WindowSize } from "./window-geometry";
import { WINDOW_OPACITY_PERCENT, FOLLOW_ACTIVE_OPACITY, isWindowOpacityPercent, isInactiveWindowOpacity } from "../../app/desktop/window";
import type { InactiveWindowOpacity } from "../../app/desktop/window";
import { DEFAULT_CONFIRMATION_STYLE, isConfirmationStyle } from "../../app/desktop/dialog";
import type { ConfirmationStyle } from "../../app/desktop/dialog";
import { SETTING_KEYS } from "../../storage/paths";
import { exactRecord, isNonnegativeInteger } from "../../shared/validation";
import type { ParameterlessMessageId } from "../../shared/messages/types";
import type { ApplicationTiming, SettingDefinition, SettingLocation, StoredSetting, SettingApplication, RestoredValue } from "../definition";
import { INITIAL_SETTING_REVISION } from "../definition";

const DESKTOP_SETTING_VERSION = 1;

export interface DesktopValues {
  confirmationStyle: ConfirmationStyle;
  confirmQuit: boolean;
  windowFade: boolean;
  restorePage: boolean;
  startupPage: NavigationDestination;
  login: boolean;
  background: boolean;
  alwaysOnTop: boolean;
  startupFocus: boolean;
  startupState: StartupWindowState;
  tray: boolean;
  opacity: number;
  inactiveOpacity: InactiveWindowOpacity;
  titleBar: TitleBarStyle;
  rememberPosition: boolean;
  rememberSize: boolean;
  sizeLocked: boolean;
  defaultSize: WindowSize;
  display: DisplayPreference;
  closeBehavior: CloseBehavior;
}

export type DesktopSettingId = keyof DesktopValues;
export type DesktopValue = DesktopValues[DesktopSettingId];
export type DesktopDefinition<T> = SettingDefinition<T> & Readonly<{
  label: Extract<ParameterlessMessageId, `ui.desktop.${string}`>;
  help: Extract<ParameterlessMessageId, `ui.desktop.${string}`>
}>;
type DesktopDefinitions = { [K in DesktopSettingId]: DesktopDefinition<DesktopValues[K]> };
export type DesktopSettingState = Readonly<{
  record: StoredSetting<DesktopValue>;
  application: SettingApplication<DesktopValue>
}>;
export type DesktopSettingsSnapshot = Readonly<Record<DesktopSettingId, DesktopSettingState>>;
export type DesktopSettingChange<K extends DesktopSettingId = DesktopSettingId> = Readonly<{
  key: K;
  expectedRevision: number;
  value: DesktopValues[K]
}>;

function isBoolean(value: unknown): value is boolean {
  return typeof value === "boolean";
}

function definition<T>(key: string, defaultValue: T, validate: (value: unknown) => value is T, location: SettingLocation, timing: ApplicationTiming, label: DesktopDefinition<T>["label"], help: DesktopDefinition<T>["help"]): DesktopDefinition<T> {
  const restore = (value: unknown): RestoredValue<T> => validate(value) ? { ok: true, value } : { ok: false };
  return Object.freeze({
    key,
    defaultValue,
    validate,
    restore,
    location,
    timing,
    label,
    help,
    version: DESKTOP_SETTING_VERSION,
    earlyStartup: true,
    importable: true,
    resettable: true,
    migrate: (_version: number, value: unknown) => restore(value)
  });
}

export const DESKTOP_SETTINGS: DesktopDefinitions = {
  confirmationStyle: definition(SETTING_KEYS.confirmationStyle, DEFAULT_CONFIRMATION_STYLE, isConfirmationStyle, { category: "interface", section: "auxiliary" }, "immediate", "ui.desktop.confirmationStyle", "ui.desktop.confirmationStyle.help"),
  confirmQuit: definition(SETTING_KEYS.confirmQuit, false, isBoolean, { category: "general", section: "exit" }, "immediate", "ui.desktop.confirmQuit", "ui.desktop.confirmQuit.help"),
  windowFade: definition(SETTING_KEYS.windowFade, true, isBoolean, { category: "interface", section: "animation" }, "immediate", "ui.desktop.windowFade", "ui.desktop.windowFade.help"),
  restorePage: definition(SETTING_KEYS.restorePage, false, isBoolean, { category: "general", section: "startup" }, "next-startup", "ui.desktop.restorePage", "ui.desktop.restorePage.help"),
  startupPage: {
    ...definition(SETTING_KEYS.startupPage, DEFAULT_PAGE, isNavigationDestination, { category: "general", section: "startup" }, "next-startup", "ui.desktop.startupPage", "ui.desktop.startupPage.help"),
    restore: (value) => ({ ok: true, value: isNavigationDestination(value) ? value : DEFAULT_PAGE }),
    migrate: (_version, value) => ({ ok: true, value: isNavigationDestination(value) ? value : DEFAULT_PAGE })
  },
  login: definition(SETTING_KEYS.login, false, isBoolean, { category: "general", section: "startup" }, "immediate", "ui.desktop.login", "ui.desktop.login.help"),
  background: definition(SETTING_KEYS.background, false, isBoolean, { category: "general", section: "startup" }, "next-startup", "ui.desktop.background", "ui.desktop.background.help"),

  alwaysOnTop: definition(SETTING_KEYS.alwaysOnTop, false, isBoolean, { category: "window", section: "display" }, "immediate", "ui.desktop.alwaysOnTop", "ui.desktop.alwaysOnTop.help"),
  startupFocus: definition(SETTING_KEYS.startupFocus, true, isBoolean, { category: "window", section: "display" }, "next-startup", "ui.desktop.startupFocus", "ui.desktop.startupFocus.help"),
  startupState: definition(SETTING_KEYS.startupState, DEFAULT_STARTUP_WINDOW_STATE, isStartupWindowState, { category: "window", section: "display" }, "next-startup", "ui.desktop.startupState", "ui.desktop.startupState.help"),
  tray: definition(SETTING_KEYS.tray, true, isBoolean, { category: "window", section: "display" }, "immediate", "ui.desktop.tray", "ui.desktop.tray.help"),
  opacity: definition(SETTING_KEYS.opacity, WINDOW_OPACITY_PERCENT.maximum, isWindowOpacityPercent, { category: "window", section: "display" }, "immediate", "ui.desktop.opacity", "ui.desktop.opacity.help"),
  inactiveOpacity: definition(SETTING_KEYS.inactiveOpacity, FOLLOW_ACTIVE_OPACITY, isInactiveWindowOpacity, { category: "window", section: "display" }, "immediate", "ui.desktop.inactiveOpacity", "ui.desktop.inactiveOpacity.help"),
  titleBar: definition(SETTING_KEYS.titleBar, DEFAULT_TITLE_BAR_STYLE, isTitleBarStyle, { category: "window", section: "display" }, "next-startup", "ui.desktop.titleBar", "ui.desktop.titleBar.help"),

  rememberPosition: definition(SETTING_KEYS.rememberPosition, false, isBoolean, { category: "window", section: "geometry" }, "next-startup", "ui.desktop.rememberPosition", "ui.desktop.rememberPosition.help"),
  rememberSize: definition(SETTING_KEYS.rememberSize, false, isBoolean, { category: "window", section: "geometry" }, "next-startup", "ui.desktop.rememberSize", "ui.desktop.rememberSize.help"),
  sizeLocked: definition(SETTING_KEYS.sizeLocked, false, isBoolean, { category: "window", section: "geometry" }, "immediate", "ui.desktop.sizeLocked", "ui.desktop.sizeLocked.help"),
  defaultSize: definition(SETTING_KEYS.defaultSize, DEFAULT_WINDOW_SIZE, isDefaultWindowSize, { category: "window", section: "geometry" }, "immediate", "ui.desktop.defaultSize", "ui.desktop.defaultSize.help"),
  display: definition(SETTING_KEYS.display, DEFAULT_DISPLAY, isDisplayPreference, { category: "window", section: "geometry" }, "next-startup", "ui.desktop.display", "ui.desktop.display.help"),

  closeBehavior: definition(SETTING_KEYS.closeBehavior, DEFAULT_CLOSE_BEHAVIOR, isCloseBehavior, { category: "window", section: "close" }, "immediate", "ui.desktop.closeBehavior", "ui.desktop.closeBehavior.help")
};

export const DESKTOP_SETTING_IDS = Object.keys(DESKTOP_SETTINGS) as DesktopSettingId[];

export function desktopSettingTarget(key: DesktopSettingId) {
  return `desktop-${key}`;
}

export function isDesktopSettingId(value: unknown): value is DesktopSettingId {
  return typeof value === "string" && Object.hasOwn(DESKTOP_SETTINGS, value);
}

export function isDesktopSettingChange(value: unknown): value is DesktopSettingChange {
  return exactRecord(value, ["key", "expectedRevision", "value"]) && isDesktopSettingId(value.key) && isNonnegativeInteger(value.expectedRevision) && DESKTOP_SETTINGS[value.key].validate(value.value);
}

export function defaultDesktopSettings(): DesktopSettingsSnapshot {
  return Object.fromEntries(DESKTOP_SETTING_IDS.map((key) => {
    const definition = DESKTOP_SETTINGS[key];
    const record = { version: definition.version, revision: INITIAL_SETTING_REVISION, value: definition.defaultValue };
    const application = { stored: record.value, timing: definition.timing, status: "pending" as const, effective: null };
    return [
      key,
      { record, application }
    ];
  })) as Record<DesktopSettingId, DesktopSettingState>;
}

export function sameDesktopValue(left: DesktopValue | null, right: DesktopValue | null) {
  return isWindowSize(left) && isWindowSize(right) ? left.width === right.width && left.height === right.height : left === right;
}

export function sameDesktopApplication(left: DesktopSettingState["application"], right: DesktopSettingState["application"]): boolean {
  if (left.status !== right.status || left.timing !== right.timing) return false;
  if (!sameDesktopValue(left.stored, right.stored) || !sameDesktopValue(left.effective, right.effective)) return false;

  return left.status !== "failed" || (right.status === "failed" && left.error.id === right.error.id);
}
