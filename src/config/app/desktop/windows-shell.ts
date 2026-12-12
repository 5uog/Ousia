/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const WINDOWS_POWERSHELL = Object.freeze({
  path: ["System32", "WindowsPowerShell", "v1.0", "powershell.exe"],
  arguments: ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand"]
});

export const WINDOWS_SHELL = Object.freeze({ developmentProductName: "Electron", iconDirectory: "shell-icons", iconIndex: 0 });

export const WINDOWS_ICO = Object.freeze({ size: 256, resizeQuality: "best" } as const);
