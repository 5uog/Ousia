/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { dialog } from "electron";
import type { BrowserWindow } from "electron";
import { writeFile } from "node:fs/promises";
import type { Application } from "../../../startup/composition";
import { translate } from "../../../../config/shared/messages/catalog";

export async function exportLogs(window: BrowserWindow, application: Application): Promise<boolean> {
  const snapshot = application.snapshot();
  const result = await dialog.showSaveDialog(window, {
    title: translate(snapshot.appearance.language, { id: "ui.log.export" }),
    defaultPath: `${snapshot.product}-logs.json`,
    filters: [
      {
        name: translate(snapshot.appearance.language, { id: "ui.file.json" }),
        extensions: ["json"]
      }
    ]
  });
  if (result.canceled || !result.filePath) return false;

  await writeFile(result.filePath, `${JSON.stringify(snapshot.logs, null, 2)}\n`, "utf8");

  return true;
}
