/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Menu } from "electron";
import type { BrowserWindow } from "electron";
import type { SettingsMenuAnchor } from "../../config/ipc/contract";
import { SETTINGS_CATEGORIES } from "../../config/ui/settings-categories";
import { translate } from "../../config/shared/messages/catalog";
import { ApplicationFailure } from "../../config/shared/messages/failure";
import type { Application } from "../startup/composition";

export function createSettingsMenu(window: BrowserWindow, application: Application) {
  let active: Menu | null = null;

  function open(anchor: SettingsMenuAnchor): Promise<boolean> {
    if (active) return Promise.resolve(false);

    const zoom = window.webContents.getZoomFactor();
    const bounds = window.getContentBounds();
    const x = Math.round(anchor.x * zoom);
    const y = Math.round(anchor.y * zoom);
    if (x >= bounds.width || y >= bounds.height) throw new ApplicationFailure({ id: "error.invalid.request" });

    const snapshot = application.snapshot();
    let selected = false;
    const menu = Menu.buildFromTemplate(SETTINGS_CATEGORIES.map(({ id, label }) => ({
      label: translate(snapshot.appearance.language, { id: label }),
      type: "radio",
      checked: id === snapshot.settingsCategory,
      click: () => {
        if (active !== menu || window.isDestroyed()) return;

        application.navigate({ page: "settings", category: id });
        selected = true;
      }
    })));

    active = menu;
    return new Promise((resolve, reject) => {
      try {
        menu.popup({
          window,
          x,
          y,
          callback: () => {
          if (active === menu) active = null;
          resolve(selected);
        }
        });
      } catch (error) {
        active = null;
        reject(error);
      }
    });
  }

  return {
    open,
    dispose() {
      const menu = active;
      active = null;
      if (menu && !window.isDestroyed()) menu.closePopup(window);
    }
  };
}
