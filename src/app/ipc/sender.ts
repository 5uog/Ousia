/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow, IpcMainEvent, IpcMainInvokeEvent } from "electron";

export function trustedSender(window: BrowserWindow, url: string, event: IpcMainInvokeEvent | IpcMainEvent): boolean {
  if (window.isDestroyed() || window.webContents.isDestroyed()) return false;

  const frame = event.senderFrame;
  return (frame !== null && event.sender === window.webContents && frame === window.webContents.mainFrame && frame.url === url);
}
