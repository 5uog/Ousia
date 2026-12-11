/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow } from "electron";
import { writeFile } from "node:fs/promises";
import type { Application } from "../../../startup/composition";
import { LOG_EXPORT } from "../../../../config/event-stream/log-export";
import { translate } from "../../../../config/shared/messages/catalog";

export async function exportLogs(window: BrowserWindow, application: Application, dialog: typeof import("electron").dialog, active: () => boolean): Promise<boolean> {
  const snapshot = application.snapshot();
  const result = await dialog.showSaveDialog(window, {
    title: translate(snapshot.appearance.language, { id: "ui.log.export" }),
    defaultPath: `${snapshot.product}${LOG_EXPORT.fileSuffix}`,
    filters: [
      {
        name: translate(snapshot.appearance.language, { id: "ui.file.json" }),
        extensions: [LOG_EXPORT.extension]
      }
    ]
  });

  if (!active()) return false;
  if (result.canceled || !result.filePath) {
    application.log({ id: "log.logs.export_cancelled" });
    return false;
  }

  try {
    await writeFile(result.filePath, `${JSON.stringify(snapshot.logs, null, LOG_EXPORT.indentation)}\n`, LOG_EXPORT.encoding);
  } catch (error) {
    application.playSound("error");
    throw error;
  }

  application.log({ id: "log.logs.exported" });
  application.playSound("success");

  return true;
}
