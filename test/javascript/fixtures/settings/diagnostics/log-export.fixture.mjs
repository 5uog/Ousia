/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

export const logExportCases = {
  settingsLogExport: {
    temporaryExportScope: "ousia-log-export-",
    log: () => ({ id: /** @type {const} */ ("log.started") }),
    exportedLogFilename: "logs.json",
    exportLogs: () => ({}),
    canceled: false,
    at: -1,
    save: () => ({ canceled: true })
  }
};
