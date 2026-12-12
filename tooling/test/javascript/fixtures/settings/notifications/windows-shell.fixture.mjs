/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const windowsShellCases = {
  setup: {
    programs: /** @type {const} */ ("C:\\Redirected Programs"),
    executable: "C:\\Ousia\\Ousia.exe",
    executable2: "C:\\Source\\node_modules\\electron\\dist\\electron.exe",
    source: /** @type {const} */ ("C:\\Source"),
    programsScript: "src/app/icons/scripts/programs.ps1",
    encodedCommandIndex: -1,
    scriptEncoding: /** @type {const} */ ("utf16le"),
    userData: /** @type {const} */ ("C:\\User\\Ousia"),

    applicationId: /** @type {const} */ ("io.ousia.desktop"),
    clsid: /** @type {const} */ ("{A8A95A25-B6B3-46CF-A948-8F8E7B8EFB55}"),
    createWindowsShellIdentity: "C:\\Windows",
    joinSecond: "Ousia.lnk",
    joinSecondElectronLnk: "Electron.lnk",

    expectedWidth: /** @type {const} */ (256),
    expectedHeight: /** @type {const} */ (256)
  },

  settingsWindowsShellIcon: {
    packagedCases: () => [false, true],
    from: () => [137, 80, 78, 71, 13, 10, 26, 10],
    from2: () => [1, 2, 3],
    joinSecond: "Electron.lnk",
    joinSecondOusiaLnk: "Ousia.lnk",
    foreign: () => ({ target: "C:\\Other\\Other.exe", appUserModelId: "other.desktop", icon: "foreign.ico", iconIndex: 0 }),
    readUInt16LE: 2,
    readUInt16LEValue4: 4,
    readUInt32LE: 14,
    readUInt32LEValue18: 18,
    at: -1,
    operation: "create",
    expectedArgs: "",
    args: "",
    iconIndex: 0,
    subarray: 22
  }
};
