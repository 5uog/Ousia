/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import type { Menu } from "electron";
import type { Application } from "../../../startup/composition";
import { DESKTOP_PLATFORMS } from "../../../../constants/desktop-platform";
import { MACOS_QUIT_ACCELERATOR } from "../../../../config/app/desktop/platform";
import { translate } from "../../../../config/shared/messages/catalog";

export function observeApplicationMenu(menu: typeof Menu, application: Application, quit: () => void) {
  let language = application.snapshot().appearance.language;

  function synchronize() {
    menu.setApplicationMenu(process.platform === DESKTOP_PLATFORMS.mac ? menu.buildFromTemplate([
      {
        role: "appMenu",
        submenu: [
          { role: "about" },
          { type: "separator" },
          { role: "services" },
          { type: "separator" },
          { role: "hide" },
          { role: "hideOthers" },
          { role: "unhide" },
          { type: "separator" },
          { label: translate(language, { id: "ui.quit" }), accelerator: MACOS_QUIT_ACCELERATOR, click: quit }
        ]
      },
      { role: "editMenu" },
      { role: "windowMenu" }
    ]) : null);
  }

  synchronize();
  return application.subscribe((snapshot) => {
    if (snapshot.appearance.language === language) return;

    language = snapshot.appearance.language;
    synchronize();
  });
}
