/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const loginAndStartupCases = {
  settingsLinuxLogin: {
    loginHomeDirectory: "login-home",
    systemConfigDirectory: "system",
    split: () => /\r?\n/u,
    expectedGroup: /** @type {const} */ ("[Desktop Entry]"),
    expectedLength: /** @type {const} */ (5),
    set: "Type=Application",
    write: true,
    visibleAutostartEntry: false,
    reconcile: true,
    writeDisabled: false,
    hiddenAutostartEntry: true,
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

    maximizedStartupState: "maximized",
    expectedValue: /** @type {const} */ ("maximized"),
    minimizedStartupState: "minimized",
    expectedValueMinimized: /** @type {const} */ ("minimized"),
    normalStartupState: "normal",
    expectedValueNormal: /** @type {const} */ ("normal"),
    fullscreenStartupState: "fullscreen",
    expectedValueFullscreen: /** @type {const} */ ("fullscreen")
  },

  settingsWindowsLogin: {
    initiallyPackaged: true,
    unpacked: false,
    expectedWritesAfterReconcile: 1,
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
    unrecognizedStartupArguments: () => ["--other-mode"],
    writeDisabled: false,
    expectedWrites: /** @type {const} */ (2)
  }
};
