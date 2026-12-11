/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { BrowserWindow, Session } from "electron";

export function installFontPermission(session: Session, currentWindow: () => BrowserWindow | null, url: string) {
  function permitted(contents: BrowserWindow["webContents"] | null, permission: string, mainFrame: boolean, requestingUrl?: string) {
    const current = currentWindow();
    return permission === "local-fonts" && mainFrame && current !== null && !current.isDestroyed() && contents !== null && contents === current.webContents && contents.mainFrame.url === url && (requestingUrl === undefined || requestingUrl === url);
  }

  session.setPermissionCheckHandler((contents, permission, _origin, details) => permitted(contents, permission, details.isMainFrame, details.requestingUrl));
  session.setPermissionRequestHandler((contents, permission, callback, details) => callback(permitted(contents, permission, details.isMainFrame, details.requestingUrl)));
}
