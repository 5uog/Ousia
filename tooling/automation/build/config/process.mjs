/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { DEPENDENCY_DIRECTORY } from "../../../shared/repository/config/paths.mjs";

export const LINUX_ELECTRON_SANDBOX = Object.freeze({ filename: "chrome-sandbox", owner: 0, group: 0, mode: 0o4755, permissionMask: 0o7777, privilegeCommand: "sudo" });

export const CONTAINER_COMPATIBILITY = Object.freeze({
  environment: "OUSIA_DOCKER_HEADLESS",
  enabled: "1",
  sandboxArgument: "--no-sandbox",
  displayEnvironment: "DISPLAY",
  displayCommand: "xvfb-run",
  displayArguments: ["-a"]
});

export const BUILD_PROCESS_POLICY = Object.freeze({
  command: "powershell.exe",
  args: ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command"],
  queryScript: "tooling/automation/build/scripts/powershell/windows-process-inventory.ps1",
  timeoutMs: 10000,
  restartWaitMs: 15000,
  restartPollMs: 250,
  electronExecutables: { win32: `${DEPENDENCY_DIRECTORY}/electron/dist/electron.exe`, darwin: `${DEPENDENCY_DIRECTORY}/electron/dist/Electron.app/Contents/MacOS/Electron`, linux: `${DEPENDENCY_DIRECTORY}/electron/dist/electron` },
  macInventory: {
    command: "ps",
    args: ["-ww", "-axo", "comm="]
  },
  linuxInventory: "/proc"
});
