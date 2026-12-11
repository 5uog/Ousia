/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import storagePaths from "./data/paths.json";

export const STORAGE_PATHS = Object.freeze(storagePaths);
export const ICON_FILES = Object.freeze({ pngRole: "png", gifRole: "gif", pngKind: "application-icon-png", gifKind: "application-icon-gif", origin: "application-settings" });
export const SPLASH_BACKGROUND_ROLE = "splash-background";
export const SPLASH_IMAGE_ROLE = "splash-image";
export const SPLASH_IMAGE_FILES = Object.freeze({ kind: "splash-image-png", gifKind: "splash-image-gif" });
export const THEME_BACKGROUND_FILES = Object.freeze({ kind: "theme-background-png", gifKind: "theme-background-gif", origin: ICON_FILES.origin, activeRole: "theme-background" });
export const SETTING_KEYS = Object.freeze({
  licenceAcceptance: "licence-acceptance",

  notificationPreferences: "notification-preferences",
  soundPreferences: "sound-preferences",
  badgePreferences: "badge-preferences",
  regionalPreferencePrefix: "regional-preference",
  searchPreferences: "search-preferences",
  shortcuts: "keyboard-shortcuts",
  globalShortcut: "global-shortcut",
  appearance: "appearance",
  applicationIcon: "application-icon",

  updatePreferences: "update-preferences",
  updateReservation: "update-reservation",
  updateAttempt: "update-attempt",
  updateNotesVersion: "update-notes-version",

  confirmationStyle: "desktop-confirmationStyle",
  confirmQuit: "desktop-confirmQuit",
  windowFade: "desktop-windowFade",
  navigationState: "navigation-state",
  restorePage: "desktop-restorePage",
  startupPage: "desktop-startupPage",
  startupState: "desktop-startupState",
  background: "desktop-background",
  login: "desktop-login",
  closeBehavior: "desktop-closeBehavior",
  display: "desktop-display",
  defaultSize: "desktop-defaultSize",
  rememberSize: "desktop-rememberSize",
  windowGeometry: "window-geometry",
  rememberPosition: "desktop-rememberPosition",
  startupFocus: "desktop-startupFocus",
  alwaysOnTop: "desktop-alwaysOnTop",
  tray: "desktop-tray",
  opacity: "desktop-opacity",
  inactiveOpacity: "desktop-inactiveOpacity",
  titleBar: "desktop-titleBar",
  sizeLocked: "desktop-sizeLocked",

  fileRoot: "file-root",
  resetPending: "reset-pending"
});
