/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const WINDOWS_POWERSHELL = Object.freeze({
  path: ["System32", "WindowsPowerShell", "v1.0", "powershell.exe"],
  arguments: ["-NoProfile", "-NonInteractive", "-WindowStyle", "Hidden", "-EncodedCommand"]
});

export const WINDOWS_SHELL = Object.freeze({ developmentProductName: "Electron", shortcutExtension: ".lnk", iconDirectory: "shell-icons", iconExtension: ".ico", iconIndex: 0, programsQuery: "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8; [Environment]::GetFolderPath([Environment+SpecialFolder]::Programs)" });

export const WINDOWS_ICO = Object.freeze({
  size: 256,
  header: [0, 0, 1, 0, 1, 0, 0, 0, 0, 0, 1, 0, 32, 0, 0, 0, 0, 0, 0, 0, 0, 0],
  lengthOffset: 14,
  imageOffset: 18
});
