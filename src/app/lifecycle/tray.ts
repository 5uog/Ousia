/*
 * SPDX-FileCopyrightText: 2026 Kento Konishi
 * SPDX-License-Identifier: LicenseRef-All-Rights-Reserved
 */

import { Menu, Tray } from "electron";
import type { NativeImage } from "electron";
import { DESKTOP_PLATFORMS, MACOS_TRAY_ICON_SIZE } from "../../config/app/platform";
import { translate } from "../../config/shared/messages/catalog";
import type { Application } from "../startup/composition";

function trayImage(image: NativeImage) {
  return process.platform === DESKTOP_PLATFORMS.mac ? image.resize({ width: MACOS_TRAY_ICON_SIZE, height: MACOS_TRAY_ICON_SIZE, quality: "best" }) : image;
}

export function createTray(icon: () => NativeImage, application: Application, reveal: () => void, quit: () => void) {
  let currentIcon = icon();
  const tray = new Tray(trayImage(currentIcon));
  const { product } = application.snapshot();
  let currentLanguage = application.snapshot().appearance.language;

  function update() {
    tray.setContextMenu(Menu.buildFromTemplate([
      { label: translate(currentLanguage, {
        id: "ui.open",
        params: { product }
      }), click: reveal },
      { type: "separator" },
      { label: translate(currentLanguage, { id: "ui.quit" }), click: quit }
    ]));
  }

  tray.setToolTip(product);
  tray.on("click", reveal);
  update();

  const unsubscribe = application.subscribe(({ appearance }) => {
    if (tray.isDestroyed()) return;

    const nextIcon = icon();
    if (nextIcon !== currentIcon) {
      tray.setImage(trayImage(nextIcon));
      currentIcon = nextIcon;
    }

    if (appearance.language !== currentLanguage) {
      currentLanguage = appearance.language;
      update();
    }
  });

  return () => {
    unsubscribe();
    if (!tray.isDestroyed()) tray.destroy();
  };
}
