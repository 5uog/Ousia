/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const NSIS_COMPILER = Object.freeze({ packageName: "builder-util", spawnDependency: "cross-spawn", preload: "preload", delegate: "delegate", wrapper: "makensis.cmd", directory: "windows", executable: "makensis.exe", environment: "NSISDIR" });
