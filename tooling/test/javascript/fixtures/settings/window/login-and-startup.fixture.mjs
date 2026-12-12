/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const loginAndStartupCases = {
  settingsLinuxLogin: {
    joinSecond: "login-home",
    joinSecondSystem: "system",
    split: () => /\r?\n/u,
    expectedGroup: /** @type {const} */ ("[Desktop Entry]"),
    expectedLength: /** @type {const} */ (5),
    set: "Type=Application",
    write: true,
    verifyEntrySecond: false,
    reconcile: true,
    writeDisabled: false,
    verifyEntrySecondEnabled: true,
    foreign: /** @type {const} */ ("[Desktop Entry]\nType=Application\n")
  },

  settingsStartupState: {
    state: "normal",
    destroyed: false,

    stateMaximized: "maximized",

    stateMinimized: "minimized",

    setImmediate: "fullscreen",
    setImmediateNormal: "normal",

    emit: "enter-full-screen",
    emitLeaveFullScreen: "leave-full-screen",

    applyStartupWindowStateSecond: "maximized",
    expectedValue: /** @type {const} */ ("maximized"),

    applyStartupWindowStateSecondMinimized: "minimized",
    expectedValueMinimized: /** @type {const} */ ("minimized"),

    applyStartupWindowStateSecondNormal: "normal",
    expectedValueNormal: /** @type {const} */ ("normal"),

    applyStartupWindowStateSecondFullscreen: "fullscreen",

    expectedValueFullscreen: /** @type {const} */ ("fullscreen")
  },

  settingsWindowsLogin: {
    scope: "user",
    args: () => [],
    enabled: true,
    expectedArgs: () => [],
    openAtLogin: false,
    app: () => [],
    env: () => ({}),
    write: true,
    reconcile: true,
    enabledDisabled: false,
    scopeMachine: "machine",
    name: "other-entry",
    args2: () => ["--other-mode"],
    writeDisabled: false,
    expectedWrites: /** @type {const} */ (2)
  }
};
