/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { readFileSync } from "node:fs";
import { win32 } from "node:path";
import { requirePath } from "../../../../../tooling/repository/src/filesystem/paths.mjs";
import { injected } from "../runtime.fixture.mjs";
import { createWindowsShellDependencies } from "../../../mocks/windows-shell.mock.mjs";

export const windowsShellCases = {
  setup: {
    programs: /** @type {const} */ ("C:\\Redirected Programs"),
    packagedExecutable: "C:\\Ousia\\Ousia.exe",
    developmentExecutable: "C:\\Source\\node_modules\\electron\\dist\\electron.exe",
    source: /** @type {const} */ ("C:\\Source"),
    programsScript: "src/app/icons/scripts/programs.ps1",
    encodedCommandIndex: -1,
    commandCountAfterDiscovery: 1,
    noShortcutWrites: 0,
    expectedIconType: 1,
    expectedIconCount: 1,
    scriptEncoding: /** @type {const} */ ("utf16le"),
    userData: /** @type {const} */ ("C:\\User\\Ousia"),

    applicationId: /** @type {const} */ ("io.ousia.desktop"),
    clsid: /** @type {const} */ ("{A8A95A25-B6B3-46CF-A948-8F8E7B8EFB55}"),
    systemRoot: "C:\\Windows",
    packagedShortcut: "Ousia.lnk",
    developmentShortcut: "Electron.lnk",

    expectedWidth: /** @type {const} */ (256),
    expectedHeight: /** @type {const} */ (256)
  },

  settingsWindowsShellIcon: {
    packagedCases: () => [false, true],
    initialPngBytes: () => [137, 80, 78, 71, 13, 10, 26, 10],
    customPngSuffix: () => [1, 2, 3],
    foreignPackagedShortcut: "Electron.lnk",
    foreignDevelopmentShortcut: "Ousia.lnk",
    foreign: () => ({ target: "C:\\Other\\Other.exe", appUserModelId: "other.desktop", icon: "foreign.ico", iconIndex: 0 }),
    iconTypeOffset: 2,
    iconCountOffset: 4,
    imageLengthOffset: 14,
    imageOffsetField: 18,
    latestWriteIndex: -1,
    createOperation: "create",
    packagedArguments: "",
    missingArguments: "",
    iconIndex: 0,
    icoHeaderLength: 22
  }
};

/** @param {boolean} packaged */
export function createWindowsShellFixture(packaged) {
  const { programs, packagedExecutable, developmentExecutable, source, userData, applicationId, clsid, programsScript, systemRoot, packagedShortcut, developmentShortcut } = windowsShellCases.setup;
  const executable = packaged ? packagedExecutable : developmentExecutable;
  const scriptPath = win32.join(source, programsScript);
  const script = readFileSync(requirePath(programsScript), "utf8").trimEnd();
  const { substitutions, ...dependencies } = createWindowsShellDependencies({ packaged, executable, userData, source, clsid, scriptPath, script, programs });
  const { createWindowsShellIdentity } = injected("src/app/icons/windows-shell.js", substitutions);
  const identity = createWindowsShellIdentity(systemRoot);
  const path = win32.join(programs, packaged ? packagedShortcut : developmentShortcut);

  return { identity, path, programs, source, executable, applicationId, clsid, script, ...dependencies };
}
